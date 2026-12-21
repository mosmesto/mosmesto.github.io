(function (root) {
  'use strict';
  const looks = {
    original: 'classic', river: 'azure', park: 'sage',
    brick: 'wine', paper: 'terracotta', graphite: 'nickel'
  };
  const themed = {
    azure: {name:'Синяя эмаль', eyes:'blue'},
    sage: {name:'Шалфей', eyes:'mint'},
    wine: {name:'Винная эмаль', eyes:'rose'},
    terracotta: {name:'Терракота', eyes:'amber'},
    nickel: {name:'Дымчатый никель', eyes:'steel'}
  };
  const classicThumb = 'spaceik-mos-still.webp?v=smooth-helmet';
  const loaded = new Map();
  const data = document.documentElement.dataset;
  const isThemed = skin => Object.hasOwn(themed,skin);

  function settings() {
    const requested = data.spaceikSkin;
    const skin = !requested || requested === 'auto' ? looks[data.msStyle] || 'classic' : requested;
    return {
      skin,
      color: data.spaceikEyes && data.spaceikEyes !== 'auto' ? data.spaceikEyes
        : themed[skin]?.eyes || (data.theme === 'dark' ? 'violet' : 'blue')
    };
  }

  function thumbnail(skin) {
    if(isThemed(skin)) return 'spaceik-theme-skins/' + skin + '-thumb.webp';
    if(skin === 'office' || skin === 'weekend') return 'spaceik-skin-' + skin + '-thumb.webp';
    return classicThumb;
  }

  function label(skin) {
    return themed[skin]?.name || {classic:'Классический',office:'Деловой',weekend:'Повседневный'}[skin] || 'Классический';
  }

  function atlas(skin, redraw) {
    const source = isThemed(skin) ? 'spaceik-theme-skins/' + skin + '.webp'
      : skin === 'office' || skin === 'weekend' ? 'spaceik-skin-' + skin + '.webp' : null;
    if(!source) return null;
    if(!loaded.has(skin)) {
      if(loaded.size >= 3) loaded.delete(loaded.keys().next().value);
      const image = new Image();
      const entry = {image,ready:false};
      loaded.set(skin,entry);
      image.src = source;
      image.decode().then(() => { entry.ready = true; redraw(); }).catch(() => {});
    }
    const entry = loaded.get(skin);
    return entry.ready ? entry.image : null;
  }

  root.SpaceikWardrobe = {settings,atlas,thumbnail,label};
})(window);
