// Examples fill the composer without executing. Only variable text is boxed.
window.VikiHelp = (() => {
    const commands = [
        ['add (Milk: Shamrock -2, American Cheese: Kraft -5, Milk: Chocolate 2%)','Separate items with a comma and space. Brand and quantity are optional.'],
        ['add (Eggs) From (2) days ago','Use days or weeks. The date applies to the whole list.'],
        ['move (Bread) to (Freezer)','Choose one item and a different location.'],
        ['used (Milk) (2)','For a single unit, just select the item.'],
        ['used (Eggs) (all)','Finish a batch.'],
        ['VIKI add fruit for breakfast','Ask powered mode to prepare a proposal. Reply CONFIRM or CANCEL.'],
        ['What is expiring','See items due within three days.'],
        ['Full inventory','See every batch. Tap a name to edit.'],
        ['analyze milk','Check shelf life with powered mode.'],
        ['Daily briefing','Weather and news with configured services.'],
        ['what is the time','Device date and time.']
    ];
    function showGuide() {
        const chat=document.getElementById('chatArea');
        document.getElementById('vikiCommandGuide')?.remove();
        const guide=document.createElement('article');
        guide.id='vikiCommandGuide';
        guide.className='message system command-guide';
        guide.innerHTML='<h3>Command guide</h3><p>Tap an example to fill it. Replace the boxed values. Space accepts a suggestion. Saved foods go straight to inventory.</p>';
        for (const [example,note] of commands) {
            const row=document.createElement('div');
            row.className='command-guide-row';
            const button=document.createElement('button');
            button.className='command-example';
            const pattern=/\(([^()]+)\)|(?<=VIKI ).+|(?<=analyze )milk|\bdays\b/g;
            let last=0;
            for (const match of example.matchAll(pattern)) {
                const boxed=!!match[1];
                button.append(example.slice(last,match.index)+(boxed?'(':''));
                for (const part of (match[1]||match[0]).split(/(, |: | -)/)) {
                    if (/^(, |: | -)$/.test(part)) button.append(part);
                    else {
                        const code=document.createElement('code');
                        code.textContent=part;
                        button.append(code);
                    }
                }
                if (boxed) button.append(')');
                last=match.index+match[0].length;
            }
            button.append(example.slice(last));
            button.onclick=()=>VikiComposer.fill(example);
            const p=document.createElement('p');
            p.textContent=note;
            row.append(button,p);
            guide.append(row);
        }
        chat.append(guide);
        chat.scrollTop=guide.offsetTop;
    }
    return {showGuide};
})();
