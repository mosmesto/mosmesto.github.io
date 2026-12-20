(function () {
  'use strict';

  function option(value, field) {
    return field.selectedOptions[0]?.textContent.replace(/\s*\(\d+\)$/, '').trim() || value;
  }

  function scrollBehavior() {
    return matchMedia('(prefers-reduced-motion: reduce)').matches ||
      document.documentElement.dataset.msMotion === 'off' ? 'instant' : 'smooth';
  }

  function create(form, labels) {
    const chips = form.querySelector('[data-filter-chips]');
    const total = form.querySelector('[data-filter-total]');
    const reset = form.querySelector('[type=reset]');
    let previous = '';

    function render(count) {
      total.textContent = String(count);
      const active = Object.entries(labels).flatMap(([name, label]) => {
        const field = form.elements[name];
        const value = field.type === 'checkbox' ? field.checked : field.value;
        const text = value && label(value, field);
        return text ? [[name, text]] : [];
      });
      const signature = JSON.stringify(active);
      if (signature === previous) return;
      previous = signature;
      const focused = document.activeElement?.dataset.clearFilter;
      chips.replaceChildren(...active.map(([name, label]) => {
        const button = document.createElement('button');
        const cross = document.createElement('span');
        button.type = 'button';
        button.className = 'ms-filter-chip';
        button.dataset.clearFilter = name;
        button.setAttribute('aria-label', 'Убрать фильтр «' + label + '»');
        cross.textContent = '×';
        cross.setAttribute('aria-hidden', 'true');
        button.append(label, cross);
        return button;
      }));
      chips.hidden = !active.length;
      reset.disabled = !active.length;
      if (focused && form.elements[focused]) {
        const button = [...chips.children].find(chip => chip.dataset.clearFilter === focused);
        (button || form.elements[focused]).focus({preventScroll: true});
      }
    }

    chips.addEventListener('click', event => {
      const button = event.target.closest('[data-clear-filter]');
      if (!button) return;
      const field = form.elements[button.dataset.clearFilter];
      if (field.type === 'checkbox') field.checked = false;
      else field.value = field.options?.[0]?.value || '';
      field.dispatchEvent(new Event('change', {bubbles: true}));
    });

    return {render};
  }

  window.MosFilterUI = {create, option, scrollBehavior};
})();
