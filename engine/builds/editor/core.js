  /* The level editor's middle: what every tool, panel and command of Shape signs up with. The looks are in chrome.js; each tool has a file of its own in this folder.
     See documents/editor.md for how to add one. */
  const editor = (() => {
    const commands = new Map(), panels = new Map(), tools = new Map(), ears = {};
    let tool = null;
    const el = (tag, cls = '', text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
    const on = (what, f) => { (ears[what] ??= []).push(f); }, emit = (what, more) => { for (const f of ears[what] ?? []) try { f(more); } catch (error) { console.warn('The editor:', what, error); } };
    const kept = (key, or) => { try { return JSON.parse(localStorage.getItem('editor.' + key)) ?? or; } catch { return or; } };
    const keep = (key, value) => { try { localStorage.setItem('editor.' + key, JSON.stringify(value)); } catch { /* it lasts for this visit */ } };

    /* The parts panels are made of, so they all look and behave alike. Typing in one never steers. */
    const quiet = input => { for (const type of ['keydown', 'keyup']) input.addEventListener(type, e => { e.stopPropagation(); if (type === 'keydown' && (e.key === 'Enter' && input.tagName !== 'TEXTAREA' || e.key === 'Escape')) input.blur(); }); return input; };
    const line = (label, ...what) => { const e = el('label', 'ed-line'); e.append(el('span', '', label), ...what); return e; };
    const ui = {
      el, quiet, line,
      button(label, act, title) { const b = el('button', 'ed-button', label); b.type = 'button'; if (title) b.title = title; b.onclick = e => { act(e); if (e.detail) b.blur(); }; return b; },
      row(...what) { const e = el('div', 'ed-row'); e.append(...what); return e; },
      group(title, ...what) { const e = el('div', 'ed-group'); if (title) e.append(el('b', 'ed-title', title)); e.append(...what); return e; },
      note(text) { return el('p', 'ed-note', text); },
      number(label, value, set, { min = -1e6, max = 1e6, step = 'any' } = {}) { const i = quiet(el('input')); i.type = 'number'; i.step = step; i.value = value; i.onchange = () => { const v = parseFloat(i.value); if (Number.isFinite(v)) set(clamp(v, min, max)); }; const e = line(label, i); e.input = i; return e; },
      slider(label, value, set, { min = 0, max = 1, step = 0.01, show = v => String(+(+v).toFixed(2)), done } = {}) { const i = el('input'), out = el('output', '', show(value)); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = value; quiet(i); i.oninput = () => { out.textContent = show(+i.value); set(+i.value); }; i.onchange = () => { done?.(+i.value); i.blur(); }; const e = line(label, i, out); e.input = i; e.put = v => { i.value = v; out.textContent = show(v); }; return e; },
      toggle(label, value, set) { const b = ui.button(label, () => { const v = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(v)); set(v); }); b.setAttribute('aria-pressed', String(Boolean(value))); b.put = v => b.setAttribute('aria-pressed', String(Boolean(v))); return b; },
      select(label, value, options, set) { const s = quiet(el('select')); for (const [v, name] of options) { const o = el('option', '', name); o.value = v; s.append(o); } s.value = value; s.onchange = () => { set(s.value); s.blur(); }; const e = line(label, s); e.input = s; return e; },
      text(label, value, set) { const i = quiet(el('input')); i.type = 'text'; i.value = value; i.autocomplete = 'off'; i.onchange = () => set(i.value.trim()); const e = line(label, i); e.input = i; return e; },
    };

    /* Commands. Keys are written like 'Ctrl+KeyK' or 'Shift+Digit1', in the order Ctrl, Alt, Shift. Ctrl is also a Mac's ⌘. */
    const command = c => { commands.set(c.id, { group: 'Other', enabled: () => true, ...c, keys: [c.keys ?? []].flat() }); emit('commands'); return c; };
    const run = id => { const c = commands.get(id); if (!c || !hands.on || !c.enabled()) return false; try { Promise.resolve(c.run()).catch(error => { console.warn(error); hands.say(error.message); }); } catch (error) { console.warn(error); hands.say(error.message); } emit('ran', c); draw(); return true; };
    addEventListener('keydown', e => {
      if (!hands.on || e.target.matches?.('input, textarea, select') || document.querySelector('dialog[open]:not(#controls, #marker, #shaper, #tree, #inspector, #palette, .editor)')) return;
      const pressed = (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Shift+' : '') + e.code;
      for (const c of commands.values()) if (c.keys.includes(pressed) && c.enabled()) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat || c.repeats) run(c.id); return; }
    }, true);

    /* Tools: while one is in use, presses on the view go to it before anything can be chosen. */
    const addTool = t => { tools.set(t.id, t); emit('tools'); return t; };
    function use(id) {
      const next = id ? tools.get(id) : null; if (next === tool || (next && !hands.on)) return; const was = tool; tool = null;
      try { was?.leave?.(); } catch (error) { console.warn(error); } tool = next ?? null; try { tool?.enter?.(); } catch (error) { console.warn(error); tool = null; } emit('tool', tool); hands.say(tool?.hint ?? ''); draw();
    }

    /* Panels. chrome.js puts them where they belong. `build(el)` is called once, when one is first opened; `refresh()` whenever the choice or the scene changes while it is open. */
    function panel(p) {
      const box = el('section', 'ed-panel editor'); box.id = 'ed-' + p.id; box.setAttribute('aria-label', p.title); let made = false;
      const one = { side: 'left', order: 50, icon: '', ...p, el: box, open: false,
        set(want) { want = Boolean(want); if (want === one.open) return; if (want && !made) { made = true; try { p.build(box); } catch (error) { console.warn('That panel could not be made:', p.id, error); } } one.open = want; if (want) one.refresh(); (want ? p.opened : p.closed)?.(); emit('panel', one); },
        toggle() { one.set(!one.open); }, refresh() { if (one.open) try { p.refresh?.(); } catch (error) { console.warn(error); } } };
      panels.set(p.id, one); emit('panels'); return one;
    }
    const style = css => { const s = el('style', '', css); document.head.append(s); };
    let was = false; hands.watch(() => { for (const p of panels.values()) p.refresh(); if (hands.on !== was) { was = hands.on; emit('shape', was); } emit('change'); });

    return { commands, panels, tools, command, run, addTool, use, panel, on, emit, ui, style, kept, keep, get tool() { return tool; },
      frame(now, dt) { try { tool?.frame?.(now, dt); } catch (error) { console.warn(error); use(null); } if (ears.frame) emit('frame', dt); } };
  })();

