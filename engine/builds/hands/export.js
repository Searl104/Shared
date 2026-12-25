  /* Export: ask Claude Code to write the saved positions into the source files. The recipes are already in the database, so only a short comment is sent, always in the same thread.
     It is there only inside Claude, where that can be done. */
  (async () => {
    const post = await window.claude?.use?.('comments').catch(() => null); if (!post?.sendToClaude) return;
    const b = $('shapeexport'); b.hidden = false; let busy = false;
    b.onclick = async () => {
      if (busy) return; busy = b.disabled = true;
      try {
        hands.inner.finish(); hands.say('Asking Claude to save this to the source files…');
        const text = 'Export: save the shaped positions to the source files.', mark = log.db?.doc('laser/export'), last = await mark?.get().catch(() => null), thread = last?.exists ? last.data().thread : null; let sent = null;
        if (thread) try { sent = await post.sendToClaude({ threadId: thread, text }); } catch (error) { if (!['not_found', 'reply_limit', 'invalid'].includes(error?.code)) throw error; }
        sent ??= await post.sendToClaude({ anchor: await post.anchorFor($('shape').parentElement), text });
        await mark?.set({ thread: sent.threadId, time: new Date().toISOString() }).catch(() => {});
        hands.say('Sent. Claude is saving it to the source files.');
      } catch (error) { console.warn('The export was not sent.', error); hands.say(error?.code === 'consent_required' ? 'Not sent: this page needs your leave to comment.' : 'Claude could not be reached from here. Say “export” in the chat instead.'); }
      finally { busy = b.disabled = false; }
    };
  })();

