// Load the local depth engine only when the user requests refinement.
let modelScript;
window.estimateDepth = async function startDepth(canvas){
  if (!modelScript) modelScript = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'depth.js';
    script.onload = resolve;
    script.onerror = () => { modelScript = null; reject(new Error('Could not load local model')); };
    document.head.append(script);
  });
  await modelScript;
  if (window.estimateDepth === startDepth) throw new Error('Depth unavailable');
  return window.estimateDepth(canvas);
};
