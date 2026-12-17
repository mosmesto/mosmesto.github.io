(function (root) {
  'use strict';
  const skins = new Map([
    ['office','spaceik-skin-office.webp'],
    ['weekend','spaceik-skin-weekend.webp']
  ]);
  const loaded = new Map();
  const data = document.documentElement.dataset;

  function settings() {
    return {
      skin: data.spaceikSkin || 'classic',
      color: data.spaceikEyes && data.spaceikEyes !== 'auto' ? data.spaceikEyes
        : data.theme === 'dark' ? 'violet' : 'blue'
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
