// Retain explicit Coach and product links while new visitors land in 3D.
(() => {
  const query=new URLSearchParams(location.search);
  const scene=query.get('scene');
  if(!query.has('studio') && (query.has('variant') || (scene && scene!=='gold') || query.has('photo'))) {
    location.replace('photo.html'+location.search+location.hash);
  }
})();
