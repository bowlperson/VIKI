// Inventory rows, chat receipts and the editor all address a specific batch by ID.
window.VikiStock = (() => {
    const node = (tag, cls, text) => {
        const el = document.createElement(tag);
        el.className = cls;
        if (text != null) el.textContent = text;
        return el;
    };
    const key = name => name.trim().replace(/\s+/g,' ').toLowerCase();
    const id = () => crypto.randomUUID();
    function upgrade(state) {
        let changed = false;
        const ids = new Set();
        for (const item of state.inventory) {
            if (!item.id || ids.has(String(item.id))) {
                item.id = id();
                changed = true;
            }
            ids.add(String(item.id));
        }
        return changed;
    }

    // Store the effective duration so Android alarms, the inbox, exports and
    // email all use exactly the same deadline, including partial days.
    function timeline(item, sealedDays) {
        item.shelfLife = Number(sealedDays);
        if (item.openedAt) {
            item.sealedDays = item.shelfLife;
            const elapsed = (Date.parse(item.openedAt) - Date.parse(item.addedDate)) / MS_PER_DAY;
            item.shelfLife = Math.min(item.sealedDays, elapsed + Number(item.openDays));
        } else {
            delete item.sealedDays;
            delete item.openDays;
        }
    }
    function insert(items, entry) {
        const info = entry.resolvedInfo;
        const location = entry.location || info.location;
        const quantity = Number(entry.quantity ?? 1);
        const received = entry.addedDate ? new Date(entry.addedDate) : getDeviceNow();
        const name = entry.item.trim();
        const days = Number(info.days);
        if (!name || !Number.isFinite(days) || days <= 0 || !Number.isFinite(quantity) || quantity <= 0 ||
            !['fridge','freezer','cupboard'].includes(location) || !(received <= getDeviceNow())) {
            throw new Error('Check the food name, quantity, location, date and shelf life.');
        }
        const unit = entry.unit || 'unit';
        let item = items.find(i => key(i.name) === key(name) && !i.openedAt &&
            i.location === location && (i.unit || 'unit') === unit &&
            new Date(i.addedDate).toDateString() === received.toDateString());
        if (!item) {
            item = { id:id(), name, quantity:0, location, category:info.category || 'general',
                shelfLife:days, unit, addedDate:received.toISOString(), favorite:!!info.customFavorite };
            items.push(item);
        }
        item.quantity = Number(item.quantity) + quantity;
        item.lastAdded = getDeviceNow().toISOString();
        if (entry.note) item.note = entry.note;
        return item;
    }

    function publish(entries) {
        const items = getInventory().map(item => ({...item}));
        const added = entries.map(entry => insert(items,entry));
        saveInventory(items);
        added.forEach(() => void earnCashForRegistryAddition());
        report('Added · new totals', [...new Set(added)]);
    }

    function row(item, link = false, editable = true) {
        const el = node(link ? 'div' : 'button', 'stock-row loc-' + item.location);
        const identity = node('span','stock-label');
        const title = node(link && editable ? 'button' : 'strong','stock-name',item.name);
        const target = link ? title : el;
        if (editable) {
            target.type = 'button';
            target.setAttribute('aria-label', 'Edit ' + item.name);
            target.onclick = () => edit(item.id);
        }
        const detail = node('span','stock-detail');
        detail.append(node('span','stock-place',item.location),
            document.createTextNode(' · ' + (item.openedAt ? 'Opened · ' : '') + item.category));
        identity.append(title, detail);
        const remaining = item.daysLeft;
        const time = node('span','stock-time',remaining <= 0 ? 'Expired' : remaining + 'd left');
        if (remaining <= 3) time.classList.add(remaining <= 0 ? 'past-due' : 'due-soon');
        else time.style.color = getDegradationVisual(item).color;
        const visual = node('span','life-bar');
        visual.style.setProperty('--left',getDegradationVisual(item).percent + '%');
        time.append(visual);
        const count = node('span','stock-count','×' + item.quantity);
        if (item.unit && item.unit !== 'unit') count.append(node('small','',item.unit));
        el.append(identity,count,time);
        if (item.favorite) title.append(' ★');
        return el;
    }
    function receipt(label,rows,editable) {
        const block = node('section','message stock-report');
        block.append(node('h3','',label));
        const ids = editable && new Set(getInventory().map(i=>i.id));
        for (const item of rows) {
            if (item.depleted) block.append(node('p','depleted',item.name + ' · Used all'));
            else block.append(row(item,true,editable && ids.has(item.id)));
        }
        return block;
    }

    function report(label, items) {
        const live = new Map(getExpiringItems().map(i => [i.id,i]));
        const rows = items.map(item => {
            if (!live.has(item.id)) return {name:item.name,depleted:true};
            const {id,name,location,category,quantity,unit,daysLeft,shelfLife,openedAt,favorite} = live.get(item.id);
            return {id,name,location,category,quantity,unit,daysLeft,shelfLife,openedAt,favorite};
        });
        document.getElementById('chatArea').append(receipt(label,rows,true));
        VikiChat.record({type:'report',text:label,rows});
        VikiChat.scrollToLatest();
    }

    function edit(itemId) {
        const original = getInventory().find(i => i.id === itemId);
        if (!original) return addMessage('This batch is no longer in inventory.', 'system');
        const dialog = node('dialog','stock-editor');
        dialog.setAttribute('aria-label','Edit inventory');
        dialog.innerHTML = `
            <form>
              <header><strong>Edit item</strong><button type="button" data-close aria-label="Close">×</button></header>
              <label class="wide">Name<input name="food" required></label>
              <label>Quantity<input name="quantity" type="number" step="any" min="0.001" inputmode="decimal" required></label>
              <label>Unit<input name="unit" required></label>
              <label>Location<select name="location"><option value="fridge">Fridge</option><option value="freezer">Freezer</option><option value="cupboard">Cupboard</option></select></label>
              <label>Category<input name="category" required></label>
              <label>Stored<input name="addedDate" type="datetime-local" required></label>
              <label>Unopened days<input name="days" type="number" step="any" min="0.01" required inputmode="decimal"></label>
              <label class="wide">Note<input name="note" placeholder="Optional"></label>
              <label class="check"><input type="checkbox" name="favorite">Favorite</label>
              <label class="check"><input type="checkbox" name="opened">Opened</label>
              <label data-open>Opened on<input type="datetime-local" name="openedAt"></label>
              <label data-open>Use within (days)<input name="openDays" type="number" min="1" inputmode="numeric"></label>
              <output class="wide" aria-live="polite"></output>
              <footer><button type="button" data-delete>Delete</button><button type="submit">Save changes</button></footer>
            </form>`;
        const form = dialog.querySelector('form'), f = form.elements;
        const now = formatDateTimeLocal(getDeviceNow());
        f.food.value = original.name;
        f.quantity.value = original.quantity;
        f.unit.value = original.unit || 'unit';
        f.category.value = original.category;
        f.location.value = original.location;
        f.note.value = original.note || '';
        f.addedDate.value = formatDateTimeLocal(original.addedDate);
        f.addedDate.max = f.openedAt.max = now;
        f.favorite.checked = !!original.favorite;
        f.days.value = original.sealedDays || original.shelfLife;
        f.opened.checked = !!original.openedAt;
        f.openedAt.value = original.openedAt ? formatDateTimeLocal(original.openedAt) : now;
        const base = key(original.name.split(/[:;]/)[0]);
        f.openDays.value = original.openDays || VikiFoods.opened[base] || VikiFoods.opened[getAssetInfo(base).presetName] || '';
        const output = form.querySelector('output');
        function preview() {
            f.location.className = 'loc-' + f.location.value;
            const opened = f.opened.checked;
            form.querySelectorAll('[data-open]').forEach(el => el.hidden = !opened);
            f.openedAt.disabled = f.openDays.disabled = !opened;
            f.openedAt.required = f.openDays.required = opened;
            f.openedAt.min = f.addedDate.value;
            const sealed = Date.parse(f.addedDate.value) + Number(f.days.value)*MS_PER_DAY;
            const end = opened ? Math.min(sealed, Date.parse(f.openedAt.value) + Number(f.openDays.value)*MS_PER_DAY) : sealed;
            const split = opened && !original.openedAt && +f.quantity.value > 1;
            output.textContent = (split ? 'Opens one unit. ' : '') + (opened && !f.openDays.value
                ? 'Enter the package’s after-opening limit.'
                : (opened ? 'Use by ' : 'Open by ') + new Date(end).toLocaleDateString() + ' · Estimate, check label');
        }
        const close = () => dialog.close();
        form.querySelector('[data-close]').onclick = close;
        dialog.addEventListener('close', () => dialog.remove());
        form.querySelector('[data-delete]').onclick = () => {
            if (!confirm('Delete this batch of ' + original.name + '?')) return;
            saveInventory(getInventory().filter(i => i.id !== itemId));
            close();
            addMessage(original.name + ' deleted.', 'system');
        };
        form.oninput = preview;
        form.onsubmit = e => {
            e.preventDefault();
            if (!f.food.value.trim() || !f.category.value.trim() || !f.unit.value.trim()) {
                output.textContent = 'Enter a name, category and unit.';
                return;
            }
            const item = {...original, name:f.food.value.trim(), quantity:Number(f.quantity.value),
                unit:f.unit.value.trim(), category:f.category.value.trim(), location:f.location.value,
                note:f.note.value.trim(), favorite:f.favorite.checked, addedDate:new Date(f.addedDate.value).toISOString()};
            const items = getInventory().map(i => i.id === itemId ? item : i);
            if (f.opened.checked) {
                if (!original.openedAt && item.quantity > 1) {
                    items.push({...item, id:id(), quantity:item.quantity-1, shelfLife:+f.days.value});
                    item.quantity = 1;
                }
                item.openedAt = new Date(f.openedAt.value).toISOString();
                item.openDays = +f.openDays.value;
            } else delete item.openedAt;
            timeline(item, f.days.value);
            const rules = {...getFavoriteRules()};
            if (original.favorite) {
                const previous = normalizeItemName(original.name);
                const other = items.find(i=>i.favorite && i.id!==itemId && normalizeItemName(i.name)===previous);
                if (other) rules[previous] = {days:other.sealedDays || other.shelfLife, category:other.category, location:other.location};
                else delete rules[previous];
            }
            if (item.favorite && ['constructor','prototype','__proto__'].includes(normalizeItemName(item.name))) {
                output.textContent = 'Choose a different favorite name.';
                return;
            }
            if (item.favorite) rules[normalizeItemName(item.name)] = {days:+f.days.value,category:item.category,location:item.location};
            databaseState.favoriteRules = rules;
            saveInventory(items);
            close();
            if (document.body.dataset.vikiView === 'chat') report('Updated',[item]);
        };
        preview();
        document.body.append(dialog);
        dialog.showModal();
        form.querySelector('[data-close]').focus();
    }
    function editPreset(name = '') {
        const db = getAssetDatabase();
        const preset = db[name];
        const dialog = node('dialog','stock-editor');
        dialog.setAttribute('aria-label','Food preset');
        dialog.innerHTML = `
            <form>
              <header><strong>Food preset</strong><button type="button" data-close aria-label="Close">×</button></header>
              <label class="wide">Food<input name="food" required></label>
              <label class="wide">Category<input name="category" required></label>
              <label>Location<select name="location"><option value="fridge">Fridge</option><option value="freezer">Freezer</option><option value="cupboard">Cupboard</option></select></label>
              <label>Days<input name="days" inputmode="numeric" type="number" min="1" required></label>
              <output class="wide" role="status">Changes apply to future additions.</output>
              <footer><button type="button" data-delete>Delete</button><button type="submit">Save preset</button></footer>
            </form>`;
        const form = dialog.querySelector('form'), f = form.elements;
        f.food.value = name;
        f.category.value = preset?.category || '';
        f.location.value = preset?.location || 'fridge';
        f.days.value = preset?.days || '';
        const finish = () => { dialog.close(); renderSortingRules(); };
        form.querySelector('[data-close]').onclick = () => dialog.close();
        const remove = form.querySelector('[data-delete]');
        remove.hidden = !preset;
        remove.onclick = () => {
            if (!confirm('Delete the preset for ' + name + '?')) return;
            const rules = {...db};
            delete rules[name];
            saveAssetDatabase(rules);
            finish();
        };
        form.onsubmit = e => {
            e.preventDefault();
            const food = key(f.food.value);
            if (!food || ['__proto__','prototype','constructor'].includes(food) || /[():;,]/.test(food) ||
                !f.category.value.trim() || (food !== name && Object.hasOwn(db,food))) {
                form.querySelector('output').textContent = 'Enter a unique food name and a category.';
                return;
            }
            const rules = {...db};
            delete rules[name];
            rules[food] = {category:key(f.category.value),location:f.location.value,days:Number(f.days.value)};
            saveAssetDatabase(rules);
            finish();
        };
        dialog.addEventListener('close', () => dialog.remove());
        document.body.append(dialog);
        dialog.showModal();
    }
    return {upgrade,timeline,insert,publish,report,receipt,row,edit,editPreset};
})();
