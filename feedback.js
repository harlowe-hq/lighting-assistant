// Feedback stays in the current tab until the reviewer explicitly copies or shares it.
(() => {
  const dialog = $('feedbackDialog'), note = $('feedbackNote');
  const canvas = $('feedbackCanvas'), pin = $('feedbackPin');
  const share = $('shareFeedback'), copy = $('copyFeedback'), issue = $('openIssue');
  const status = $('feedbackStatus'), fallback = $('manualCopy');
  let spot, context, setup;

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
    if (!other) lines.push(useDepth && depth ? 'Depth on' : 'Flat view', ...lamps.map(describeLight));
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
    return ['Harlowe Lighting Assistant', note.value.trim(), mark, setup].filter(Boolean).join('\n\n');
  }

  function refresh() {
    status.textContent = '';
    fallback.hidden = true;
    copy.disabled = share.disabled = issue.disabled = !note.value.trim();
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
    snapshot();
    mark(null);
    share.hidden = !navigator.share;
    $('publicFeedback').open = false;
    dialog.showModal();
    dialog.scrollTop = 0;
  };
  $('closeFeedback').onclick = () => dialog.close();
  $('markSpot').onclick = e => {
    const box = canvas.getBoundingClientRect();
    mark(e.detail === 0 ? {x:50, y:50} : {
      x: Math.round(100 * clamp((e.clientX - box.left) / box.width)),
      y: Math.round(100 * clamp((e.clientY - box.top) / box.height))
    });
  };
  $('clearSpot').onclick = () => mark(null);
  note.oninput = refresh;

  copy.onclick = async () => {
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
  issue.onclick = () => {
    const link = new URL('https://github.com/harlowe-hq/lighting-assistant/issues/new');
    link.searchParams.set('title', 'Feedback · ' + context);
    link.searchParams.set('body', message());
    if (link.href.length > 7400) {
      status.textContent = 'This setup is too long for a link. Use Copy feedback instead.';
      return;
    }
    window.open(link.href, '_blank', 'noopener,noreferrer');
  };
})();
