function placementSVG(lamp, scene, fill, ambientOnly = false) {
  const angle = Math.max(-80, Math.min(80, Math.round(Number(lamp.azimuth) || 0)));
  const distance = Math.max(0.3, Math.min(5, Number(lamp.distance) || 1));
  const side = angle > 0 ? 1 : -1;
  const radians = angle * Math.PI / 180;
  // Compress the distance scale to keep the symbol clear of the camera and subject.
  const radius = ambientOnly ? 99 : 68 + 34 * Math.log(distance / 0.3) / Math.log(5 / 0.3);
  const x = radius * Math.sin(radians), y = radius * Math.cos(radians);
  const subject = scene === 'product' ? 'Product' : scene==='background' ? 'Backdrop' : 'Subject';
  const source = ambientOnly ? 'Window' : 'Light';
  const placement = (ambientOnly ? '' : distance.toFixed(1) + ' m · ') +
    Math.abs(angle) + '°' + (angle ? (side < 0 ? ' L' : ' R') : '');
  const id = 'placement-' + source + '-' + angle + '-' + Math.round(distance * 10);
  const ink = '#272a2a', amber = '#bb551f';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 260"
    style="display:block;width:100%;height:auto" role="img"
    aria-label="${source}, ${placement}. ${subject} facing camera${fill ? ', white reflector on the other side' : ''}."
    font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif" font-size="17"
    font-weight="550" text-anchor="middle" fill="${ink}" stroke-linecap="round" stroke-linejoin="round">
    <defs>
      <pattern id="${id}-grid" width="16" height="16" patternUnits="userSpaceOnUse">
        <circle cx="8" cy="8" r=".85" fill="#deddd7"/>
      </pattern>
      <linearGradient id="${id}-beam" x1="0" x2="0" y1="1" y2="0">
        <stop stop-color="#e99642" stop-opacity=".5"/>
        <stop offset=".76" stop-color="#f5b964" stop-opacity=".17"/>
        <stop offset="1" stop-color="#f5b964" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <rect width="480" height="260" fill="#f7f6f3"/>
    <rect width="480" height="260" fill="url(#${id}-grid)"/>
    <g transform="translate(240 76)">
      <path d="M-102 0a102 102 0 0 0 204 0M0 21V124" fill="none" stroke="#babbb5" stroke-dasharray="3 5"/>
      <g transform="rotate(${-angle})">
        <path d="M-42-28H42L${ambientOnly ? 22 : 9} ${radius-10}H-${ambientOnly ? 22 : 9}Z" fill="url(#${id}-beam)"/>
        <path d="M0 22V${radius-14}" stroke="${amber}" stroke-width="1.4" stroke-dasharray="3 4"/>
        <g transform="translate(0 ${radius})" stroke="${ink}" fill="#fff" stroke-width="2">
          ${ambientOnly ? `<rect x="-24" y="-9" width="48" height="18" rx="2"/>
            <path d="M-8-9V9M8-9V9M-24 0H24"/>
            <path d="M-24-13H24" stroke="${amber}" stroke-width="3"/>`
          : `<rect x="-10" y="-3" width="20" height="17" rx="3"/>
            <path d="M-6-3L-15-12H15L6-3Z" fill="#fff2dd"/>
            <path d="M-5 4H5M-5 8H5" stroke-width="1.6"/>
            <path d="M-15-13H15" stroke="${amber}" stroke-width="3"/>`}
        </g>
      </g>
      ${angle ? `<path d="M0 37A37 37 0 0 ${side<0 ? 1 : 0} ${37*Math.sin(radians)} ${37*Math.cos(radians)}" fill="none" stroke="${amber}" stroke-width="1.8"/>` : ''}
      <g transform="translate(${x + side*(ambientOnly ? 36 : 30)} ${y})" text-anchor="${side<0 ? 'end' : 'start'}">
        <text y="-3" fill="${amber}" font-weight="650">${source}</text>
        <text y="18" font-size="16" font-weight="500">${placement}</text>
      </g>
      ${fill ? `<g transform="translate(${-side*133} 30)">
        <g transform="rotate(${-side*23})" stroke="${ink}" stroke-width="2">
          <rect x="-6" y="-27" width="12" height="54" rx="5" fill="white"/>
          <path d="M${side*11}-19v38" stroke="#b9b9b3" stroke-width="1.5"/>
        </g>
        <text y="50">Reflector</text>
      </g>` : ''}
      <text y="-35">${subject}</text>
      <circle r="22" fill="#fff" stroke="#d2d0c8" stroke-width="1.3"/>
      <g stroke="${ink}" stroke-width="2" fill="none">
        ${scene==='background' ? `<path d="M-13-10H13V8H-13ZM-8 8V13M8 8V13"/>` : scene==='product' ? `<path d="M0-14L13-7V7L0 14L-13 7V-7ZM-13-7L0 0L13-7M0 0V14M-6.5-10.5L6.5-3.5"/>`
          : `<circle cy="-6" r="6"/><path d="M-12 11C-12 0 12 0 12 11Z"/>`}
        <g transform="translate(0 138)">
          <rect x="-17" y="-6" width="34" height="15" rx="3" fill="#fff"/>
          <path d="M-9-6V-15H9V-6M-9-11H9M-10 0H-7M8 1H11"/>
        </g>
      </g>
      <text y="170">Camera</text>
    </g>
  </svg>`;
}
