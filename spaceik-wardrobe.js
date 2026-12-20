(function (root) {
  'use strict';
  const skins = new Map([
    ['office','spaceik-skin-office.webp'],
    ['weekend','spaceik-skin-weekend.webp']
  ]);
  const loaded = new Map();
  const data = document.documentElement.dataset;

  function settings() {
    const looks = {
      river: {skin:'classic', dark:'blue', light:'blue'},
      park: {skin:'weekend', dark:'mint', light:'mint'},
      brick: {skin:'weekend', dark:'rose', light:'rose'},
      paper: {skin:'office', dark:'amber', light:'amber'},
      graphite: {skin:'office', dark:'steel', light:'steel'}
    };
    const look = looks[data.msPageColor];
    const appearance = data.theme === 'dark' ? 'dark' : 'light';
    return {
      skin: data.spaceikSkin && data.spaceikSkin !== 'classic' ? data.spaceikSkin : look?.skin || 'classic',
      color: data.spaceikEyes && data.spaceikEyes !== 'auto' ? data.spaceikEyes
        : look?.[appearance] || (appearance === 'dark' ? 'violet' : 'blue')
    };
  }

  function atlas(skin, redraw) {
    if (!skins.has(skin)) return null;
    if (!loaded.has(skin)) {
      const image = new Image();
      const entry = {image,ready:false};
      loaded.set(skin,entry);
      image.src = skins.get(skin);
      image.decode().then(() => { entry.ready = true; redraw(); }).catch(() => {});
    }
    const entry = loaded.get(skin);
    return entry.ready ? entry.image : null;
  }

  root.SpaceikWardrobe = {settings,atlas};
})(window);
