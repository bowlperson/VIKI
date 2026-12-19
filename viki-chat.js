// Keep chat on this device, separate from inventory exports and cloud sync.
// Store data only. Never restore HTML, pending operations or AI context.
window.VikiChat = (() => {
    const HOUR = 3600000, SESSION = 12 * HOUR, RETENTION = 7 * 24 * HOUR;
    let db, scroll, current, history, toggle, started, timer;
    let records = [];
    const early = [];

    function load() {
        return new Promise((resolve,reject) => {
            const request = indexedDB.open('viki-chat',1);
            request.onupgradeneeded = () => {
                request.result.createObjectStore('messages',{autoIncrement:true});
            };
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                db = request.result;
                const read = db.transaction('messages').objectStore('messages').getAll();
                read.onerror = () => reject(read.error);
                read.onsuccess = () => resolve(read.result);
            };
        });
    }
    function write(entry) {
        if (!db) return;
        try {
            const store = db.transaction('messages','readwrite').objectStore('messages');
            store.add(entry);
        } catch (error) { console.warn('Chat save unavailable',error); }
    }
    function prune(now) {
        const cutoff = now - RETENTION;
        if (!records.some(entry => entry.at <= cutoff)) return;
        records = records.filter(entry => entry.at > cutoff);
        if (db) {
            const cursor = db.transaction('messages','readwrite').objectStore('messages').openCursor();
            cursor.onsuccess = () => {
                const row = cursor.result;
                if (!row) return;
                if (row.value.at <= cutoff) row.delete();
                row.continue();
            };
        }
        if (!history.hidden) showOlder();
        updateToggle();
    }
    function record(data) {
        if (!started) { early.push(data); return; }
        const entry = {...data,at:Date.now(),session:started};
        records.push(entry);
        write(entry);
    }
    function restore(entry,archived) {
        if (entry.type === 'report') return VikiStock.receipt(entry.text,entry.rows,!archived);
        const msg = document.createElement('div');
        msg.className = 'message ' + entry.type;
        const body = document.createElement('span');
        body.className = 'terminal-message-body';
        body.textContent = entry.text;
        msg.append(body);
        return msg;
    }
    function updateToggle() {
        toggle.hidden = !records.some(entry => entry.session !== started && entry.type !== 'greeting');
        if (toggle.hidden) history.hidden = true;
        toggle.textContent = history.hidden ? '↑ Show History' : '↓ Hide History';
        toggle.setAttribute('aria-expanded',String(!history.hidden));
    }
    function showOlder() {
        const fragment = document.createDocumentFragment();
        let previous;
        for (const entry of records) {
            if (entry.session === started || entry.type === 'greeting') continue;
            if (entry.session !== previous) {
                const time = document.createElement('time');
                const date = new Date(entry.at);
                time.dateTime = date.toISOString();
                time.textContent = date.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'});
                fragment.append(time);
                previous = entry.session;
            }
            fragment.append(restore(entry,true));
        }
        history.replaceChildren(fragment);
    }
    function scrollToLatest() {
        if (scroll) scroll.scrollTop = scroll.scrollHeight;
    }
    function greet(now) {
        started = now;
        record({type:'greeting'});
        aiConversation.length = 0;
        VikiTerminal.finishAll();
        history.hidden = true;
        history.replaceChildren();
        const greeting = document.createElement('div');
        greeting.id = 'vikiBootMessages';
        current.replaceChildren(greeting);
        for (const text of VIKI_PERSONALITY.bootMessages) {
            const message = document.createElement('div');
            message.className = 'message assistant';
            greeting.append(message);
            VikiTerminal.render(message,text,'assistant');
        }
        updateToggle();
        // The history button sits one scroll gesture above the new greeting,
        // even when the current conversation is too short to fill the screen.
        scroll.scrollTop = toggle.offsetHeight;
    }
    function refresh() {
        const now = Date.now();
        prune(now);
        const idle = !pendingQuestions && !poweredMode && !VikiComposer.busy &&
            !document.getElementById('typingIndicator').classList.contains('active');
        if (now - started >= SESSION && !document.hidden && idle) greet(now);
        clearTimeout(timer);
        const expiry = records.length ? records[0].at + RETENTION : Infinity;
        const next = Math.min(started + SESSION,expiry) - now;
        timer = setTimeout(refresh,next > 0 ? next : 30000);
    }
    async function init() {
        scroll = document.getElementById('chatScroll');
        current = document.getElementById('chatArea');
        history = document.getElementById('chatHistory');
        toggle = document.getElementById('historyToggle');
        try { records = await load(); }
        catch (error) { console.warn('Using session-only chat',error); }
        started = records.at(-1)?.session;
        if (!started || Date.now()-started >= SESSION) greet(Date.now());
        else {
            for (const entry of records) {
                if (entry.session === started && entry.type !== 'greeting') current.append(restore(entry,false));
            }
            updateToggle();
        }
        for (const data of early.splice(0)) {
            record(data);
            current.append(restore(data,false));
        }
        toggle.onclick = () => {
            prune(Date.now());
            if (toggle.hidden) return;
            history.hidden = !history.hidden;
            if (history.hidden) history.replaceChildren();
            else showOlder();
            updateToggle();
            scroll.scrollTop = 0;
        };
        window.addEventListener('viki-native-resume',refresh);
        document.addEventListener('visibilitychange',refresh);
        refresh();
        scrollToLatest();
    }
    return {init,record,scrollToLatest};
})();
