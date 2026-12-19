// Native textarea for Android selection/IME. A non-interactive layer paints the
// same string. Parsing is independent of key events so paste and Send agree.
window.VikiComposer = (() => {
    const places = ['Cupboard','Freezer','Fridge'];
    const handles = text => /^(?:add|added|bought|got|purchased|received|stored|move|use|used|remove|removed|viki)\b/i.test(text);
    let input, mirror, menu, selected, busy = false, error = '';
    const same = (a,b) => a.trim().toLowerCase() === b.trim().toLowerCase();
    function requireThat(ok,message) { if (!ok) throw new Error(message); }
    const exact = name => getInventory().filter(i => same(i.name,name));

    function parseAdd(text) {
        const clean = text.trim().replace(/[.!?]+$/,'');
        requireThat(!/,(?! [^\s,])/.test(clean), 'Use a comma and one space between items.');
        const match = clean.match(/^add\s*\(([^()]*)\)(.*)$/i);
        if (!match) {
            requireThat(!/[()]/.test(clean), 'Use add (Milk, Eggs) From (2) days ago');
            const dated = extractAddedDatePhrase(clean);
            const entries = parseBatchAddCommands(dated.text) || [parseInventoryPhrase(dated.text,'add')];
            requireThat(entries.every(e => e?.item), 'Enter at least one item.');
            return entries.map(e => ({...e, addedDate:e.addedDate || dated.addedDate}));
        }
        const inside = extractAddedDatePhrase('add ' + match[1].trim());
        const tail = match[2].trim();
        requireThat(!tail || !inside.addedDate, 'Enter the purchase date once.');
        let addedDate = inside.addedDate;
        if (tail) {
            const date = tail.match(/^from\s*\((\d+)\)\s*(?:\{(days?|weeks?)\}|(days?|weeks?))\s+ago$/i);
            const phrase = date ? 'from ' + date[1] + ' ' + (date[2] || date[3]) + ' ago' : tail;
            const dated = extractAddedDatePhrase('add stock ' + phrase);
            requireThat(dated.text === 'add stock' && dated.addedDate, 'Use From (2) days ago or From (1) week ago.');
            addedDate = dated.addedDate;
        }
        const list = inside.addedDate ? inside.text.slice(4) : match[1];
        return list.split(', ').map(part => {
            const unit = part.trim().match(/^(.*?)(?:\s*-(\d+))?$/);
            const item = unit[1].trim();
            const quantity = Number(unit[2] ?? 1);
            requireThat(item && !/[-:]$|^[:-]|\s-\s*|--|(?:-\d+[^%\d])/.test(item) &&
                item.split(':').length <= 2 && /[\p{L}]/u.test(item.split(':')[0]), 'Enter a food, optionally followed by : Brand and -2.');
            requireThat(Number.isSafeInteger(quantity) && quantity > 0, 'Use a positive whole number.');
            // Reject two recognizable foods accidentally joined by a space.
            const prefix = item.split(':')[0].trim();
            if (!getAssetInfo(prefix).presetMatched) {
                const words = prefix.split(/\s+/);
                for (let n=1;n<words.length;n++) {
                    if (getAssetInfo(words.slice(0,n).join(' ')).presetMatched &&
                        getAssetInfo(words.slice(n).join(' ')).presetMatched) {
                        throw new Error('Separate foods with a comma and a space.');
                    }
                }
            }
            return {item,quantity,addedDate};
        });
    }

    function choose(name, selectedId, location) {
        const matches = exact(name).filter(i => (!location || i.location === location) &&
            (selectedId == null || i.id === selectedId));
        requireThat(matches.length === 1, matches.length ? 'Select a specific batch from the suggestions.' : 'Select an item in inventory.');
        return matches[0];
    }
    function parseChange(text, selectedId) {
        requireThat(!text.includes(','),'Choose one item at a time.');
        const moving = /^move/i.test(text);
        let [,name,value] = text.match(moving ? /^move\s*\(([^()]+)\)\s+to\s*\(([^()]+)\)$/i :
            /^used?\s*\(([^()]+)\)(?:\s*\((\d+|all)\))?$/i) || [];
        if (!name && !/[()]/.test(text)) {
            const legacy = parseInventoryPhrase(text,moving?'move':'use');
            name = legacy?.item;
            value = moving ? legacy?.location : legacy?.allRequested ? 'all' : legacy?.quantity;
            if (legacy?.location && !moving && name) selectedId = choose(name,selectedId,legacy.location).id;
        }
        requireThat(name,'Choose an item and complete the command.');
        const item = choose(name,selectedId);
        if (moving) {
            const location = places.find(place => value && same(place,value))?.toLowerCase();
            requireThat(location && location !== item.location, 'Choose a different storage location.');
            return {item,location};
        }
        const quantity = String(value).toLowerCase() === 'all' || (!value && item.quantity <= 1) ? Number(item.quantity) : Number(value);
        requireThat(quantity > 0 && quantity <= item.quantity,'Enter a quantity up to ' + item.quantity + ' or all.');
        return {item,quantity};
    }

    // Build the *entire* proposal on a copy. No inventory, preset or cash write
    // is allowed before confirmation, including when the model returns a mix.
    async function powered(text) {
        requireThat(!isLLMDisabled(), 'VIKI needs powered mode. Turn off NO_LLM in Settings and configure a provider.');
        const snapshot = JSON.stringify(getInventory());
        const items = JSON.parse(snapshot);
        const payload = await callAI('Plan inventory commands. Use modify_item with location for moves. Preserve brand after a colon. Include only requested changes. Request: ' + text,
            {apply:false,disableWebSearch:true,currentFacts:''});
        if (!payload.actions.length) return addMessage(payload.message,'powered');
        const commands = [], touched = new Set();
        let rewards = 0;
        for (const action of payload.actions) {
            const {type,name,location} = action;
            requireThat(typeof name === 'string' && name.trim() && !/[(),\n]/.test(name), 'Ask VIKI for named inventory changes only.');
            requireThat(!location || places.some(p => p.toLowerCase() === location),'Unknown storage location.');
            const qty = Number(action.quantity ?? 1);
            if (type === 'add_item') {
                const preset = getAssetInfo(name);
                const resolvedInfo = preset.presetMatched ? preset : {days:action.shelfLife,location,category:action.category || 'general'};
                requireThat(typeof resolvedInfo.category === 'string' && Number.isSafeInteger(qty),'Invalid addition.');
                const item = VikiStock.insert(items,{item:name,quantity:qty,location,addedDate:action.addedDate,resolvedInfo});
                touched.add(item);
                commands.push(`add (${name} -${qty}) · ${item.location} · ${item.category} · ${item.shelfLife} days · ${new Date(item.addedDate).toLocaleDateString()}`);
                rewards++;
                continue;
            }
            const matches = items.filter(i => same(i.name,name) && (type === 'modify_item' || !location || i.location === location));
            requireThat(matches.length === 1, 'Ambiguous or missing batch for ' + name + '. Select it in inventory.');
            const item = matches[0];
            touched.add(item);
            if (type === 'modify_item') {
                if (location && item.location !== location) {
                    item.location = location;
                    commands.push(`move (${name}) to (${location})`);
                }
                if (action.shelfLife != null && +action.shelfLife !== item.shelfLife) {
                    requireThat(Number.isFinite(+action.shelfLife) && +action.shelfLife > 0, 'Invalid timeline.');
                    VikiStock.timeline(item,+action.shelfLife);
                    commands.push(`Set ${name} to ${action.shelfLife} days`);
                }
                requireThat(action.quantity == null || +action.quantity === +item.quantity,'Ask VIKI to add or use a quantity.');
            } else {
                requireThat(['consume_item','remove_item'].includes(type),'Only inventory changes can be submitted here.');
                const amount = type === 'remove_item' ? +item.quantity : qty;
                requireThat(amount > 0 && amount <= item.quantity,'Insufficient stock for ' + name);
                item.quantity -= amount;
                item.lastUsed = new Date().toISOString();
                if (!item.quantity) items.splice(items.indexOf(item),1);
                commands.push(`used (${name}) (${item.quantity ? amount : 'all'}) · ${item.location}`);
            }
        }
        requireThat(commands.length,'No supported changes were proposed.');
        showFinalConfirmation(commands.join('\n'), () => {
            if (snapshot !== JSON.stringify(getInventory())) return addMessage('Inventory changed. Ask VIKI to prepare a fresh proposal.', 'error');
            saveInventory(items);
            for (let i=0;i<rewards;i++) void earnCashForRegistryAddition();
            VikiStock.report('Confirmed',[...touched]);
        });
    }

    async function run(text, selectedId) {
        busy = true;
        try {
            if (/^viki\b/i.test(text)) {
                const body = text.slice(4).trim();
                if (body) await powered(body);
            } else if (/^removed?\b/i.test(text)) {
                addMessage('Use used (item) (all) to finish a batch.', 'system');
            } else if (/^(?:move|used?)\b/i.test(text)) {
                const {item,location,quantity} = parseChange(text,selectedId);
                if (location) moveItem(item.name,location,item.id);
                else useItem(item.name,quantity,item.location,item.id);
                VikiStock.report(location ? 'Moved' : 'Used ×' + quantity, [item]);
            } else await prepareBatchAddition(parseAdd(text));
        } finally { busy = false; }
    }

    function set(value, caret=value.length) {
        input.value = value;
        input.setSelectionRange(caret,caret);
        error = '';
        paint();
    }
    function fill(value) {
        selected = null;
        input.focus();
        set(value);
    }
    function start(verb) {
        input.focus();
        selected = null;
        set(verb + ' ()',verb.length+2);
    }
    function beforeSend(text) {
        if (/^(add|move|used?)$/i.test(text)) { start(text); return true; }
        try {
            if (/^add\b/i.test(text)) parseAdd(text);
            if (/^(move|used?)\b/i.test(text)) parseChange(text,selected?.id);
        } catch (e) {
            error = e.message;
            input.focus();
            paint();
            return true;
        }
        return false;
    }
    function context() {
        const pos = input.selectionStart, value = input.value;
        const left = value.slice(0,pos), right = value.slice(pos);
        const verb = value.match(/^(add|move|used?)\b/i)?.[1].toLowerCase();
        const first = value.match(/^\w+\s*\(([^()]*)\)/);
        const name = first?.[1] || '';
        if (selected && !same(selected.name,name)) selected = null;
        const item = selected || (exact(name).length === 1 && exact(name)[0]);
        const inside = left.lastIndexOf('(') > left.lastIndexOf(')');
        const field = inside ? left.slice(left.lastIndexOf('(')+1) : '';
        const part = field.split(',').pop().trimStart();
        const second = inside && left.includes(')');
        return {pos,value,left,right,verb,first,name,item,inside,field,part,second};
    }
    function options(c) {
        const {left,verb,part,item,inside,second,field,value} = c;
        if (!verb || pendingQuestions) return [];
        const choices = [];
        const option = (label,apply,disabled=false) => choices.push({label,apply,disabled});
        if (verb === 'add') {
            if (second) option('Number of days or weeks');
            else if (inside && /-\d*$/.test(part)) {
                option('Add unit number');
                if (part.endsWith('-')) option('Continue name',()=>replaceLeft(c,1,''));
            } else if (inside && part.trim() && c.right === ')' && !part.endsWith(':')) {
                option('From…',()=>set(value+' From ()', value.length+7));
            } else if (!inside && /\)\s*f(?:r(?:o(?:m)?)?)?$/i.test(left)) {
                option('From',()=>set(left.slice(0,left.lastIndexOf(')')+1)+' From ()',left.lastIndexOf(')')+8));
            } else if (!inside && /from\s*\(\d+\)\s*[a-z]*$/i.test(left)) {
                const typed = left.split(')').pop().trim().toLowerCase();
                for (const word of ['day','week']) {
                    const unit = word + (/\(1\)\s*\w*$/.test(left) ? '' : 's');
                    if (unit.startsWith(typed) || typed === word+'s') option(unit,()=>set(left.slice(0,left.lastIndexOf(')')+1)+' '+unit+' ago'));
                }
            }
        } else if (inside && !second && (verb==='move' || field.trim()) && !field.includes(',')) {
            const query = field.toLowerCase().trim();
            const matches = getExpiringItems().filter(i=>i.name.toLowerCase().includes(query))
                .sort((a,b)=>Number(b.name.toLowerCase().startsWith(query))-Number(a.name.toLowerCase().startsWith(query))).slice(0,5);
            for (const match of matches.reverse()) {
                const meta = match.location + ' · ×' + match.quantity + ' · ' + (match.openedAt ? 'open ' : '') + new Date(match.addedDate).toLocaleDateString();
                option(match.name + '  ·  ' + meta,()=>{
                    selected = match;
                    const next = verb + ' (' + match.name + ')' + (verb==='move' ? ' to ()' : match.quantity>1 ? ' ()' : '');
                    set(next,next.endsWith('()') ? next.length-1 : next.length);
                });
            }
        } else if (second && verb === 'move') {
            for (const place of places.filter(p => p.toLowerCase().startsWith(field.toLowerCase()))) {
                option(place,()=>set(value.slice(0,value.lastIndexOf('(')+1)+place+')'), item?.location === place.toLowerCase());
            }
        } else if (second && item?.quantity > 1) {
            option('Number');
            if ('all'.startsWith(field.toLowerCase())) option('All',()=>set(value.slice(0,value.lastIndexOf('(')+1)+'all)'));
        }
        return choices;
    }
    function replaceLeft(c,n,replacement,skip=0) {
        const head = c.left.slice(0,c.pos-n) + replacement;
        set(head+c.right,head.length+skip);
    }
    function space(c) {
        if (/^(add|move|used?)$/i.test(c.value)) { start(c.value); return true; }
        const choices = options(c).filter(o=>o.apply && !o.disabled);
        if (c.verb !== 'add') {
            if (c.inside && !c.second && c.field.trim() && choices.length) { choices.at(-1).apply(); return true; }
            if (c.second) {
                if (c.field && choices.length===1) choices[0].apply();
                else if (/^[1-9]\d*$/.test(c.field)) set(c.value,c.pos+1);
                return true;
            }
            return false;
        }
        if (c.second && c.right.startsWith(')')) {
            if (c.field) set(c.value.trimEnd()+' ');
            return true;
        }
        if (!c.inside && choices.length===1) { choices[0].apply();return true; }
        if (c.inside && c.right.startsWith(')') && c.part && !c.part.endsWith(':')) {
            const units = c.part.match(/\s*-(\d*)$/);
            if (units) {
                if (units[1] === '0') return true;
                replaceLeft(c,units[1] === '1' || !units[1] ? units[0].length : 0,'',1);
                return true;
            }
            // Let a known multi-word name continue without entering unit mode.
            const start = c.part.toLowerCase() + ' ';
            if (c.part.includes(':') || !Object.keys(getAssetDatabase()).some(n=>n.startsWith(start))) {
                replaceLeft(c,0,' -');
                return true;
            }
        }
        return false;
    }

    function intercept(e) {
        if (pendingQuestions || !e.cancelable) return;
        const c = context();
        if (!c.verb) return;
        const ch = e.data;
        if (e.inputType.startsWith('delete')) {
            const back = e.inputType.includes('Backward');
            const start = input.selectionStart, end = input.selectionEnd;
            const cut = start===end ? c.value.charAt(back?start-1:start) : c.value.slice(start,end);
            if (/[()]/.test(cut) && start >= c.verb.length) {
                e.preventDefault();
                if (start===end && back && c.left.endsWith('(') && c.right.startsWith(')') && c.second) {
                    set(c.value.slice(0,c.value.indexOf(')')+1));
                } else if (start===end) set(c.value,c.pos+(back?-1:1));
            } else if (start===end && back && c.pos===c.verb.length && c.first) {
                e.preventDefault();
                set(c.verb.slice(0,-1));
            }
            return;
        }
        if (e.inputType !== 'insertText' || input.selectionStart !== input.selectionEnd) return;
        if (ch===' ' && space(c)) {e.preventDefault();return;}
        if (ch===')' && c.right.startsWith(')')) { e.preventDefault();set(c.value,c.pos+1);return; }
        if (ch==='(' && c.inside && !c.field) {e.preventDefault();return;}
        if (c.verb==='add' && c.inside && !c.second) {
            if (ch===',' && /\s*-\d*$/.test(c.part)) {
                e.preventDefault();
                const end = c.part.match(/\s*-(\d*)$/);
                replaceLeft(c,!end[1] || end[1]==='1' ? end[0].length : 0,',');
                return;
            }
            if (ch==='%' && / -\d+$/.test(c.part)) {
                e.preventDefault();
                const number = c.part.split('-').pop();
                replaceLeft(c,number.length+1,number+'%');
                return;
            }
            if (/-\d*$/.test(c.part) && !/^\d+$/.test(ch)) {
                if (ch==='-' || / -\d*$/.test(c.part) || /-\d+$/.test(c.part)) e.preventDefault();
            }
        }
        if (c.second && c.verb==='add' && !/^\d+$/.test(ch)) e.preventDefault();
        if (c.second && c.verb==='move' && !places.some(p=>p.toLowerCase().startsWith((c.field+ch).toLowerCase()))) e.preventDefault();
        if (c.second && c.verb!=='add' && c.verb!=='move' && !/^(?:\d*|a|al|all)$/i.test(c.field+ch)) e.preventDefault();
        if (!c.inside && c.first && c.verb==='add' && ch===',') {
            e.preventDefault();
            const pos = c.value.indexOf(')');
            set(c.value.slice(0,pos)+','+c.value.slice(pos),pos+1);
        }
    }
    function paint() {
        const c = context();
        const choices = options(c);
        let invalid = error;
        if (c.verb && !pendingQuestions && !invalid && !c.first && /[()]/.test(c.value)) invalid = 'Check the parentheses.';
        if (c.verb && c.first && !pendingQuestions && !invalid) {
            if (c.verb==='add') {
                try { parseAdd(c.first[0]); } catch (e) {invalid = e.message;}
                if (c.second || /-\d*$/.test(c.part) || (!c.inside && choices.length)) invalid = '';
                if (!c.inside && !choices.length && c.value.slice(c.first[0].length).trim()) {
                    try { parseAdd(c.value); } catch (e) {invalid = e.message;}
                }
            } else if (c.value.includes(',')) invalid = 'One item at a time';
            else if (c.second && c.field && !choices.some(x=>x.apply && !x.disabled) &&
                (c.verb==='move' || !/^\d+$/.test(c.field) || +c.field > c.item?.quantity || +c.field===0)) invalid = 'Check the value';
        }
        input.setAttribute('aria-invalid',String(!!invalid));
        input.style.height='auto';
        input.style.height=Math.min(input.scrollHeight+2,136)+'px';
        mirror.replaceChildren();
        const caret = document.createElement('i');
        const write = (value,cls) => {
            const span=document.createElement('span');
            span.className=cls;
            span.textContent=value;
            mirror.append(span);
        };
        let offset = 0, inSlot = false;
        const tokens = c.verb ? c.value.split(/([(),:]|\b(?:add|from|to|ago|move|use|used|weeks?|days?)\b|\d+| -)/i) : [c.value];
        for (const token of tokens) {
            const cls = /^[(),:]$/.test(token) ? 'syntax' : /^\d+$/.test(token) ? 'literal' : inSlot ? 'slot' : 'keyword';
            if (token==='(') inSlot=true;
            if (token===')') inSlot=false;
            if (!caret.parentNode && c.pos<=offset+token.length) {
                write(token.slice(0,c.pos-offset),cls);
                mirror.append(caret);
                write(token.slice(c.pos-offset),cls);
            } else write(token,cls);
            offset+=token.length;
        }
        mirror.scrollTop=input.scrollTop;
        menu.replaceChildren();
        if (invalid) {
            const msg = document.createElement('div');
            msg.className='command-error';
            msg.textContent=invalid;
            menu.append(msg);
        }
        for (const option of choices) {
            const el = document.createElement(option.apply?'button':'div');
            el.textContent=option.label;
            if (option.apply) {
                el.disabled=!!option.disabled;
                el.onpointerdown=e=>e.preventDefault();
                el.onclick=()=>{input.focus();option.apply();};
            }
            menu.append(el);
        }
        menu.hidden = !menu.childElementCount || document.activeElement!==input;
        if (!menu.hidden) {
            menu.style.left=Math.max(0,Math.min(caret.offsetLeft-22,input.clientWidth-menu.offsetWidth))+'px';
            menu.style.maxHeight=Math.max(80,input.getBoundingClientRect().top-10)+'px';
            menu.scrollTop=menu.scrollHeight;
        }
    }

    function init() {
        input=document.getElementById('messageInput');
        mirror=document.querySelector('.code-mirror');
        menu=document.getElementById('suggestions');
        let prior;
        input.addEventListener('beforeinput',e=>{
            prior = {value:input.value,start:input.selectionStart,end:input.selectionEnd};

            if (['insertParagraph','insertLineBreak'].includes(e.inputType)) {
                e.preventDefault();sendMessage();return;
            }
            intercept(e);
        });
        input.addEventListener('keydown',e=>{
            if (e.key==='Enter' && !e.isComposing) { e.preventDefault();sendMessage(); }
        });
        input.addEventListener('input',e=>{
            error='';
            // Some Android keyboards commit a space as a composition update,
            // or send non-cancelable beforeinput. Replay that boundary once.
            if (prior && !pendingQuestions && !e.isComposing && prior.start===prior.end &&
                /^(?:add|move|used?)\b/i.test(prior.value) && e.data===' ' &&
                input.value===prior.value.slice(0,prior.start)+' '+prior.value.slice(prior.start)) {
                const updated=input.value;
                input.value=prior.value;
                input.setSelectionRange(prior.start,prior.start);
                const c=context();
                if (!space(c)) set(updated,prior.start+1);
            }
            prior=null;
            paint();
        });
        input.addEventListener('scroll',()=>{mirror.scrollTop=input.scrollTop;});
        input.addEventListener('blur',()=>{menu.hidden=true;});
        for (const event of ['click','focus','keyup','select']) input.addEventListener(event,paint);
        window.addEventListener('resize',paint);
        paint();
    }
    return {init,fill,beforeSend,handles,run,parseAdd,parseChange,get busy(){return busy;},
        takeSelection:()=>selected?.id,clear:()=>{selected=null;set('');}};
})();
