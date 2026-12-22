// The canvas stays local. Send only the fields shown in the feedback dialog.
(() => {
  const dialog = $('feedbackDialog'), note = $('feedbackNote');
  const canvas = $('feedbackCanvas'), pin = $('feedbackPin');
  const share = $('shareFeedback'), copy = $('copyFeedback'), send = $('sendFeedback');
  const name = $('feedbackName'), editor = $('feedbackEditor'), receipt = $('feedbackReceipt');
  const status = $('feedbackStatus'), fallback = $('manualCopy');
  const coach = $('screen');
  const notify = coach ? say : toast;
  let spot, context, setup;
  let sending = false, attempt;
  function prefillReviewer() {
    name.value = (new URLSearchParams(location.hash.slice(1)).get('reviewer') || '').slice(0, 60);
  }
  prefillReviewer();
  window.addEventListener('hashchange', prefillReviewer);
  // Keep a typed name or an explicitly cleared field when switching links.
  name.addEventListener('input', () => window.removeEventListener('hashchange', prefillReviewer), {once:true});
  if (location.origin !== 'https://harlowe-hq.github.io') {
    send.hidden = true;
    $('feedbackPrivacy').textContent = 'Copy or share your feedback here. Direct submission is available on the online demo.';
  }

  function describeLight(lamp, i) {
    const model = catalog[lamp.model];
    const power = !lamp.on ? 'off' : lamp.boost ? 'Boost' : lamp.bright + '%';
    const color = lamp.rgb ? 'Hue ' + lamp.hue + '°' : lamp.temp + ' K';
    const coverage = model.zoom ? lamp.spread + '° beam' : lamp.spread + '% spread';
    return [
      (i + 1) + '. ' + model.name + ' ' + model.version + (i === active ? ' (selected)' : ''),
      lamp.background ? 'background' : 'subject', power, color, lamp.distance + ' m',
      'horizontal ' + lamp.azimuth + '°, vertical ' + lamp.elevation + '°',
      coverage, 'aim ' + Math.round(lamp.x * 100) + '%, ' + Math.round(lamp.y * 100) + '%'
    ].join(' · ');
  }

  function snapshot() {
    if ($('shot') && typeof window.studioReview === 'function') {
      ({context, setup} = window.studioReview(canvas));
      $('feedbackContext').textContent = context;
      return;
    }
    if (coach) {
      const mode = page === 'studio' ? sceneView : page === 'review' ? shotMode : view;
      context = ['Lighting Coach 2.0', nameJ(state.job), userPhoto ? 'Custom photo' : 'Sample', page, mode].join(' · ');
      $('feedbackContext').textContent = context;
      setup = [context, ...state.lamps.map((q, i) => [
        (i + 1) + '. ' + mLong(q.model), spec(q),
        'horizontal ' + q.azimuth + '°, vertical ' + q.elevation + '°',
        'aim ' + Math.round(q.x * 100) + '%, ' + Math.round(q.y * 100) + '%'
      ].join(' · '))].join('\n');
      const scale = Math.min(1, 800 / Math.max(coach.width, coach.height));
      canvas.width = Math.max(1, Math.round(coach.width * scale));
      canvas.height = Math.max(1, Math.round(coach.height * scale));
      canvas.getContext('2d').drawImage(coach, 0, 0, canvas.width, canvas.height);
      return;
    }
    const diagram = !$('diagram').hidden;
    const other = guiding && $('gear').value !== 'model';
    const scene = scenes[sceneId]?.title || 'Custom photo';
    const mode = diagram ? 'Top view' : view === 'compare' ? 'Compare ' + Math.round(cut) + '%' :
      view === 'original' ? 'Original' : 'Preview';
    const source = other ? $('gear').selectedOptions[0].text :
      lamps.length ? catalog[lamps[active].model].name : 'No lights';
    context = [scene, source, mode].join(' · ');
    $('feedbackContext').textContent = context;
    const lines = [context, guiding ? 'Set up my gear · ' + $('shot').selectedOptions[0].text : 'Try lights'];
    if (guiding && guideLamp()) {
      lines.push($('steps').children[1].textContent);
      if ($('reflect').checked) lines.push('Reflector in diagram');
    }
    if (!other) lines.push(layerLabel(), ...lamps.map(describeLight));
    setup = lines.join('\n');

    $('feedbackPicture').hidden = diagram || !originalPixels;
    if ($('feedbackPicture').hidden) return;
    if (nextFrame) { cancelAnimationFrame(nextFrame); repaint(); }
    const scale = Math.min(1, 800 / Math.max(before.width, before.height));
    canvas.width = Math.max(1, Math.round(before.width * scale));
    canvas.height = Math.max(1, Math.round(before.height * scale));
    const pen = canvas.getContext('2d');
    pen.drawImage(view === 'original' ? before : after, 0, 0, canvas.width, canvas.height);
    if (view === 'compare') {
      const x = Math.round(canvas.width * cut / 100);
      if (x) pen.drawImage(before, 0, 0, before.width * x / canvas.width, before.height, 0, 0, x, canvas.height);
      pen.fillStyle = 'white';
      pen.fillRect(x, 0, 2, canvas.height);
    }
  }

  function message() {
    const mark = spot ? 'Marked area from top left · ' + spot.x + '% across, ' + spot.y + '% down' : '';
    return ['Harlowe Lighting Assistant', name.value.trim(), note.value.trim(), mark, setup].filter(Boolean).join('\n\n');
  }

  function refresh() {
    status.classList.remove('error');
    status.textContent = '';
    fallback.hidden = true;
    copy.disabled = share.disabled = send.disabled = sending || !note.value.trim();
    name.readOnly = note.readOnly = $('markSpot').disabled = $('clearSpot').disabled = sending;
    send.textContent = sending ? 'Sending…' : 'Send feedback';
  }

  function mark(point) {
    spot = point;
    pin.hidden = $('clearSpot').hidden = !point;
    if (point) {
      pin.style.left = point.x + '%';
      pin.style.top = point.y + '%';
    }
    $('spotHelp').textContent = point ? 'Marked ' + spot.x + '% across, ' + spot.y + '% down' :
      'Tap the photo to mark a spot (optional).';
    refresh();
  }

  $('feedback').onclick = () => {
    if (!sending) {
      const previous = setup;
      snapshot();
      mark(note.value.trim() && previous === setup ? spot : null);
      share.hidden = !navigator.share;
      receipt.hidden = true;
      editor.hidden = false;
      $('feedbackTitle').textContent = 'Give feedback';
    }
    dialog.showModal();
    dialog.scrollTop = 0;
  };
  $('closeFeedback').onclick = $('feedbackDone').onclick = () => dialog.close();
  $('markSpot').onclick = e => {
    const box = canvas.getBoundingClientRect();
    mark(e.detail === 0 ? {x:50, y:50} : {
      x: Math.round(100 * clamp((e.clientX - box.left) / box.width)),
      y: Math.round(100 * clamp((e.clientY - box.top) / box.height))
    });
  };
  $('clearSpot').onclick = () => mark(null);
  name.oninput = note.oninput = refresh;

  send.onclick = async () => {
    if (sending || send.hidden || !note.value.trim()) return;
    const fields = {name:name.value.trim(), note:note.value.trim(), setup, spot};
    const draft = JSON.stringify(fields);
    if (attempt?.draft !== draft) attempt = {draft, id:crypto.randomUUID()};
    const {id} = attempt;
    sending = true;
    refresh();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    let error = 'We couldn’t confirm delivery. Try again or copy your feedback.';
    try {
      const result = await fetch(send.dataset.endpoint, {
        method: 'POST', credentials: 'omit', redirect: 'error', signal: controller.signal,
        headers: {'Content-Type':'application/json'}, body: JSON.stringify({id, ...fields})
      });
      if (result.status === 429) error = 'Please wait a minute before trying again.';
      if (result.status === 413) error = 'This setup is too long to send. Copy your feedback instead.';
      if (!result.ok || (await result.json()).id !== id) return;
      error = '';
      attempt = null;
      note.value = '';
      editor.hidden = true;
      receipt.hidden = false;
      $('feedbackTitle').textContent = 'Feedback received';
      $('feedbackThanks').textContent = 'Thanks! Harlowe received your feedback. Reference ' + id.slice(0, 8).toUpperCase() + '.';
      if (dialog.open) {
        dialog.scrollTop = 0;
        $('feedbackDone').focus();
      } else notify('Feedback received.');
    } catch {
      if (!navigator.onLine) error = 'You’re offline. Reconnect to send or copy your feedback.';
    } finally {
      clearTimeout(timer);
      sending = false;
      refresh();
      if (error) {
        status.classList.add('error');
        status.textContent = error;
        if (dialog.open) status.scrollIntoView({block:'nearest'});
        else notify(error);
      }
    }
  };

  copy.onclick = async () => {
    refresh();
    const text = message();
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'Copied. Paste your feedback into a message.';
    } catch {
      fallback.value = text;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
      status.textContent = 'Select and copy the note below.';
    }
  };
  share.onclick = async () => {
    try {
      await navigator.share({text:message()});
    } catch (error) {
      if (error.name !== 'AbortError') status.textContent = 'Use Copy feedback to share your note.';
    }
  };
})();
