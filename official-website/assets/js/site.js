/* dsh-lan-canvas 官网 · 交互脚本
   只做三件事：手机导航、复制、入视口渐显与首屏光晕跟随。
   不请求网络，不写本地存储，因此 file:// 直接打开也能工作。 */

(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 轻提示 ---------- */

  var toastEl = null;
  var toastTimer = 0;

  function toast(message) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = message;
    toastEl.classList.add('is-show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toastEl.classList.remove('is-show');
    }, 1800);
  }

  /* ---------- 复制 ---------- */

  function legacyCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (err) {
      ok = false;
    }
    document.body.removeChild(area);
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () {
        return true;
      }).catch(function () {
        return legacyCopy(text);
      });
    }
    return Promise.resolve(legacyCopy(text));
  }

  document.addEventListener('click', function (event) {
    var trigger = event.target.closest('[data-copy]');
    if (!trigger) return;
    var text = trigger.getAttribute('data-copy');
    if (!text) return;
    copyText(text).then(function (ok) {
      toast(ok ? '已复制到剪贴板' : '复制失败，请手动选择文本');
    });
  });

  /* ---------- 手机导航 ---------- */

  var nav = document.getElementById('primary-nav');
  var toggle = document.querySelector('.menu-toggle');

  if (nav && toggle) {
    var closeNav = function () {
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    };

    toggle.addEventListener('click', function () {
      var open = !nav.classList.contains('is-open');
      nav.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    });

    nav.addEventListener('click', function (event) {
      if (event.target.closest('a')) closeNav();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeNav();
    });

    document.addEventListener('click', function (event) {
      if (!nav.classList.contains('is-open')) return;
      if (nav.contains(event.target) || toggle.contains(event.target)) return;
      closeNav();
    });
  }

  /* ---------- 首屏光晕跟随指针 ---------- */

  var hero = document.querySelector('.hero');

  if (hero && !reduceMotion && window.matchMedia('(pointer: fine)').matches) {
    var pending = false;
    var last = null;

    var apply = function () {
      pending = false;
      if (!last) return;
      var rect = hero.getBoundingClientRect();
      var x = ((last.clientX - rect.left) / rect.width) * 100;
      var y = ((last.clientY - rect.top) / rect.height) * 100;
      hero.style.setProperty('--gx', Math.max(0, Math.min(100, x)).toFixed(2) + '%');
      hero.style.setProperty('--gy', Math.max(0, Math.min(100, y)).toFixed(2) + '%');
    };

    hero.addEventListener('pointermove', function (event) {
      last = event;
      if (pending) return;
      pending = true;
      window.requestAnimationFrame(apply);
    });

    hero.addEventListener('pointerleave', function () {
      hero.style.removeProperty('--gx');
      hero.style.removeProperty('--gy');
    });
  }

  /* ---------- 主区域按钮的按压反馈 ---------- */

  var pressSelector = [
    'main .ts-btn',
    'main .pkg__copy',
    'main .cmd__copy',
    'main .installer__tab',
    'main .installer__copy',
    'main .workflow__tab',
    'main .board__card',
    'main .btn-invert',
    'main .btn-outline-light'
  ].join(',');

  if (!reduceMotion) {
    Array.prototype.forEach.call(document.querySelectorAll(pressSelector), function (el) {
      el.addEventListener('pointerdown', function (event) {
        var rect = el.getBoundingClientRect();
        var size = Math.max(rect.width, rect.height) * 1.7;
        var ripple = document.createElement('span');
        ripple.className = 'press-ripple';
        ripple.setAttribute('aria-hidden', 'true');
        ripple.style.width = size + 'px';
        ripple.style.height = size + 'px';
        ripple.style.left = (event.clientX - rect.left - size / 2) + 'px';
        ripple.style.top = (event.clientY - rect.top - size / 2) + 'px';
        el.appendChild(ripple);
        ripple.addEventListener('animationend', function () {
          ripple.remove();
        });
      });
    });
  }

  /* ---------- 工作流标签页 ---------- */

  var workflow = document.querySelector('[data-workflow]');

  if (workflow) {
    var wfTabs = Array.prototype.slice.call(workflow.querySelectorAll('[data-step]'));
    var wfPanels = Array.prototype.slice.call(workflow.querySelectorAll('[data-panel]'));

    var selectStep = function (index, moveFocus) {
      wfTabs.forEach(function (tab, i) {
        var on = i === index;
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        tab.tabIndex = on ? 0 : -1;
        if (wfPanels[i]) wfPanels[i].hidden = !on;
      });
      if (moveFocus) wfTabs[index].focus();
    };

    wfTabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () {
        selectStep(i, false);
      });
      tab.addEventListener('keydown', function (event) {
        var next = null;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (i + 1) % wfTabs.length;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (i - 1 + wfTabs.length) % wfTabs.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = wfTabs.length - 1;
        if (next === null) return;
        event.preventDefault();
        selectStep(next, true);
      });
    });
  }

  /* ---------- 画布示意：点卡片切换检查器 ---------- */

  var board = document.querySelector('.board');

  if (board) {
    var boardCards = Array.prototype.slice.call(board.querySelectorAll('[data-board-card]'));
    var inspName = board.querySelector('[data-insp-name]');
    var inspXpath = board.querySelector('[data-insp-xpath]');
    var inspMeta = board.querySelector('[data-insp-meta]');

    boardCards.forEach(function (card) {
      card.addEventListener('click', function () {
        boardCards.forEach(function (other) {
          var on = other === card;
          other.classList.toggle('is-selected', on);
          other.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        var name = card.getAttribute('data-name');
        if (inspName) inspName.textContent = name;
        if (inspXpath) inspXpath.textContent = card.getAttribute('data-xpath') || '';
        if (inspMeta) inspMeta.textContent = card.getAttribute('data-meta') || '';
        toast('已选中 ' + name + ' · ' + card.getAttribute('data-meta'));
      });
    });
  }

  /* ---------- 安装器：切换安装目标 ---------- */

  var installer = document.querySelector('[data-installer]');

  if (installer) {
    var instTabs = Array.prototype.slice.call(installer.querySelectorAll('[data-install]'));
    var instCode = installer.querySelector('[data-install-code]');
    var instHint = installer.querySelector('[data-install-hint]');
    var instCopy = installer.querySelector('.installer__copy');

    var versionEl = document.querySelector('[data-site-version]');
    var siteVersion = versionEl ? versionEl.textContent.replace(/^v/, '').trim() : '';
    var tarballName = installer.getAttribute('data-tarball') ||
      (siteVersion ? 'dsh-lan-canvas-' + siteVersion + '.tgz' : 'dsh-lan-canvas.tgz');

    var installTargets = {
      npm: {
        code: 'dsh-lan-canvas',
        hint: '在 Plugins 里点 Add plugin，把这一行填进去'
      },
      git: {
        code: 'https://github.com/lanlan0811/dsh-lan-canvas',
        hint: '也可以填仓库 URL，pnpm 会以 git 依赖安装'
      },
      tgz: {
        code: tarballName,
        hint: '下载 Release 资产后，填本地 tarball 路径'
      }
    };

    instTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var target = installTargets[tab.getAttribute('data-install')];
        if (!target) return;
        instTabs.forEach(function (other) {
          var on = other === tab;
          other.classList.toggle('is-active', on);
          other.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        if (instCode) instCode.textContent = target.code;
        if (instHint) instHint.textContent = target.hint;
        if (instCopy) instCopy.setAttribute('data-copy', target.code);
      });
    });
  }

  /* ---------- 入视口渐显 ---------- */

  var revealSelector = [
    '.step',
    '.capability',
    '.panel',
    '.env__item',
    '.path',
    '.checklist li',
    '.numlist li',
    '.release',
    '.older__row'
  ].join(',');

  if (!reduceMotion && 'IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        observer.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });

    Array.prototype.forEach.call(document.querySelectorAll(revealSelector), function (el) {
      el.classList.add('reveal');
      observer.observe(el);
    });
  }
})();
