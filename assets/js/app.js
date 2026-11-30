
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  

  
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([key, val]) => {
      if (val === null || val === undefined || val === false) return;
      if (key === 'class') node.className = val;
      else if (key === 'text') node.textContent = val;
      else if (key.startsWith('on') && typeof val === 'function') node.addEventListener(key.slice(2), val);
      else node.setAttribute(key, val === true ? '' : val);
    });
    (children || []).forEach((c) => { if (c) node.appendChild(c); });
    return node;
  }

  function icon(name, cls) {
    const span = el('span', {});
    span.innerHTML = ICONS[name] || '';
    const result = span.firstElementChild || span;
    if (result.setAttribute) result.setAttribute('aria-hidden', 'true');
    if (cls) cls.split(/\s+/).forEach((c) => result.classList.add(c));
    return result;
  }

  function toast(message) {
    const node = $('#toast');
    node.textContent = message;
    node.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => node.classList.remove('show'), 2200);
  }

  
  function parseEmail(raw) {
    const match = /<([^>]+)>/.exec(raw || '');
    return match ? match[1].trim() : (raw || '').trim();
  }

  
  function escapeHtml(str) {
    return String(str ?? '').replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function initials(text) {
    return (text || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || '?';
  }

  

  function loadMetrika(id) {
    if (window.ym && window.__metrikaInit) return;
    window.__metrikaInit = true;

    (function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};
    m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r)return;}
    k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})
    (window, document, "script", "https://mc.yandex.ru/metrika/tag.js?id=" + id, "ym");

    window.ym(Number(id), "init", {
      ssr: true,
      webvisor: true,
      clickmap: true,
      ecommerce: "dataLayer",
      referrer: document.referrer,
      url: location.href,
      accurateTrackBounce: true,
      trackLinks: true
    });
  }

  function initMetrika(c) {
    const site = (c && c.site) || {};
    const id = String(site.metrikaId || '').trim();
    if (!site.metrikaEnabled || !/^\d{1,12}$/.test(id)) return;

    let consent = null;
    try { consent = localStorage.getItem('metrika-consent'); } catch (e) {}

    if (consent === 'accepted') { loadMetrika(id); return; }
    if (consent === 'declined') return;

    const banner = $('#cookie-banner');
    if (!banner) return;
    banner.hidden = false;
    $('#cookie-icon').appendChild(icon('cookie'));

    const decide = (answer) => {
      try { localStorage.setItem('metrika-consent', answer); } catch (e) {}
      banner.hidden = true;
      if (answer === 'accepted') loadMetrika(id);
      toast(answer === 'accepted' ? 'Аналитика включена' : 'Аналитика отключена');
    };

    $('#cookie-accept').addEventListener('click', () => decide('accepted'));
    $('#cookie-decline').addEventListener('click', () => decide('declined'));
  }

  function initTheme() {
    const btn = $('#theme-toggle');

    function paint() {
      const dark = document.documentElement.dataset.theme === 'dark';
      btn.innerHTML = '';
      btn.appendChild(icon(dark ? 'sun' : 'moon'));
      btn.setAttribute('aria-label', dark ? 'Включить светлую тему' : 'Включить тёмную тему');
    }

    paint();
    btn.addEventListener('click', () => {
      const dark = document.documentElement.dataset.theme === 'dark';
      const next = dark ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem('theme', next); } catch (e) {  }
      paint();
    });

    
    
  }

  

  function initTopbarScroll() {
    const topbar = $('.topbar');
    if (!topbar) return;
    let ticking = false;
    const apply = () => {
      topbar.classList.toggle('scrolled', window.scrollY > 40);
      ticking = false;
    };
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(apply);
    }, { passive: true });
    apply(); 
  }

  
  
  
  
  function renderSlogan(box, text) {
    if (!box) return;
    box.innerHTML = '';
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const parts = (text || '').split(/\s+/).filter(Boolean);
    if (!parts.length) { box.textContent = text || ''; return; }
    parts.forEach((word, i) => {
      const span = el('span', { class: 'slogan-word', text: word });
      if (!reduced) {
        span.style.animationDelay = (1.5 + i * 0.08).toFixed(2) + 's';
      } else {
        span.classList.add('visible');
      }
      box.appendChild(span);
      if (i < parts.length - 1) box.appendChild(document.createTextNode(' '));
    });
  }

  function renderStatus(hero) {
    const pill = $('#status-pill');
    const emoji = $('#status-emoji');
    const text = $('#status-text');
    const dot = $('#avatar-dot');
    const ring = $('#avatar-ring');

    const statusText = pick(hero.statusText, hero.statusTextEn);
    const hasStatus = !!(statusText || hero.statusEmoji);
    pill.hidden = !hasStatus;
    if (!hasStatus) { dot.hidden = true; ring.hidden = true; return; }

    emoji.textContent = hero.statusEmoji || '💬';
    text.textContent = statusText;
    pill.classList.toggle('busy', !!hero.statusBusy);

    dot.hidden = false;
    dot.className = 'avatar-dot' + (hero.statusBusy ? ' busy' : '');
    dot.title = currentLang() === 'en' ? (hero.statusBusy ? 'Do not disturb' : 'Available') : (hero.statusBusy ? 'Не беспокоить' : 'Доступен');
    ring.hidden = !hero.statusBusy;
  }

  

  

  const COMMUNITY_NAMES = { github: 'GitHub', telegram: 'Telegram', vk: 'VK', x: 'X', youtube: 'YouTube', linkedin: 'LinkedIn' };

  function renderTopbarSocials(c) {
    const box = $('#topbar-socials');
    if (!box) return;
    box.innerHTML = '';
    (c.socials || []).filter((s) => s.inHeader).forEach((s) => {
      const name = COMMUNITY_NAMES[s.icon] || s.icon || 'Соцсеть';
      const subscribe = currentLang() === 'en' ? 'Follow: ' : 'Подписаться: ';
      const href = s.headerUrl || s.url;
      const a = el('a', {
        class: 'topbar-social',
        href,
        target: '_blank',
        rel: 'noopener',
        'data-tip': subscribe + name,
        'aria-label': subscribe + name
      });
      a.appendChild(icon(s.icon || 'external'));
      box.appendChild(a);
    });
  }

  function renderProfile(c) {
    const hero = c.hero || {};
    const name = pick(hero.name, hero.nameEn);
    const username = pick(hero.username, hero.usernameEn) || name;

    
    const banner = $('#profile-banner');
    if (hero.banner) banner.style.backgroundImage = `url("${encodeURI(hero.banner)}")`;
    
    document.documentElement.style.setProperty('--banner-pos', hero.bannerPosition || 'center');
    const avatar = $('#avatar');
    if (hero.avatar) avatar.src = hero.avatar;
    avatar.alt = name ? `Аватар: ${name}` : 'Аватар профиля';

    
    $('#display-name').textContent = name;
    $('#topbar-name').textContent = username ? '@' + username : (name || t('profile'));

    const handle = $('#user-handle');
    handle.innerHTML = '';
    handle.appendChild(el('span', { class: 'hash', text: '@' }));
    handle.appendChild(el('span', { text: username || name || '' }));

    renderSlogan($('#profile-desc'), pick(hero.description, hero.descriptionEn));

    renderStatus(hero);

    
    const meta = $('#profile-meta');
    meta.innerHTML = '';
    const statusText = pick(hero.status, hero.statusEn);
    if (statusText) {
      meta.appendChild(el('span', { class: 'meta-chip' }, [
        icon('code'),
        el('span', { text: statusText })
      ]));
    }
    const since = pick(hero.since, hero.sinceEn);
    if (since) {
      meta.appendChild(el('span', { class: 'meta-chip' }, [
        icon('check'),
        el('span', { text: (currentLang() === 'en' ? 'Coding since ' : 'Разрабатываю с ') + since })
      ]));
    }
    
    const noteText = c.note && pick(c.note.text, c.note.textEn);
    if (noteText) {
      meta.appendChild(el('span', { class: 'meta-chip' }, [
        icon('chat'),
        el('span', { text: noteText })
      ]));
    }

    
    const resume = $('#resume-btn');
    const resumeCfg = c.resume || {};
    if (resumeCfg.enabled && resumeCfg.file) {
      resume.hidden = false;
      resume.href = resumeCfg.file;
      resume.textContent = pick(resumeCfg.label, resumeCfg.labelEn) || t('resume');
    } else {
      resume.hidden = true;
    }

    
    
  }

  

  function renderAbout(c) {
    const about = c.about || {};
    const lang = currentLang();
    const textBox = $('#about-text');
    textBox.innerHTML = '';
    const paragraphs = (lang === 'en' && about.paragraphsEn && about.paragraphsEn.length) ? about.paragraphsEn : (about.paragraphs || []);
    paragraphs.forEach((p) => {
      if (p && p.trim()) textBox.appendChild(el('p', { text: p }));
    });

    const facts = $('#facts');
    facts.innerHTML = '';
    (about.facts || []).forEach((f) => {
      const value = pick(f.value, f.valueEn).trim();
      const label = pick(f.label, f.labelEn).trim();
      
      if (!value) return;
      const head = el('span', { class: 'fact-chip-head' }, [
        icon(f.icon || 'star'),
        el('span', { class: 'fact-chip-label', text: label })
      ]);
      facts.appendChild(el('span', { class: 'fact-chip' }, [
        head,
        el('span', { class: 'fact-chip-value', text: value })
      ]));
    });
  }

  function renderSkills(c) {
    const box = $('#skill-groups');
    box.innerHTML = '';
    const lang = currentLang();
    (c.skills || []).forEach((group) => {
      const color = group.color || 'var(--accent)';
      const title = pick(group.title, group.titleEn);
      const items = group.items || [];
      if (!items.length) return;

      const row = el('div', { class: 'role-row' });
      items.forEach((s) => {
        const role = el('span', {
          class: 'role', title: title + (s.level ? ' · ' + s.level : ''),
          style: '--role-color:' + color   
        });
        
        const logo = typeof TECH_LOGOS !== 'undefined' && TECH_LOGOS.get(s.name);
        if (logo) {
          role.appendChild(el('span', { class: 'role-logo', 'aria-hidden': 'true', style: 'color:' + logo.color }, []));
          const svgBox = role.lastElementChild;
          svgBox.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="' + logo.path + '"/></svg>';
        } else {
          const icon = typeof SKILL_ICONS !== 'undefined' && SKILL_ICONS.get(s.name);
          const box = el('span', { class: 'role-logo', 'aria-hidden': 'true', style: 'color:' + (icon ? icon.color : color) }, []);
          box.innerHTML = icon ? icon.svg : '';
          role.appendChild(box);
        }
        role.appendChild(el('span', { text: s.name || '' }));
        if (s.level) role.appendChild(el('span', { class: 'role-level', text: s.level }));
        row.appendChild(role);
      });

      const groupEl = el('div', { class: 'skill-group' }, [
        el('h3', { text: title }),
        row
      ]);
      box.appendChild(groupEl);
    });

    
    
    const TOP = 6;
    const groups = $$('.skill-group', box);
    if (!groups.length) return;

    const hiddenThings = []; 

    const firstRow = $('.role-row', groups[0]);
    const firstRoles = $$('.role', firstRow);
    let hiddenCount = 0;

    if (firstRoles.length > TOP) {
      
      firstRoles.slice(TOP).forEach((r) => { r.classList.add('role-hidden'); hiddenThings.push({ role: r }); hiddenCount += 1; });
      if (groups.length > 1) groups.slice(1).forEach((g) => { g.classList.add('group-hidden'); hiddenThings.push({ group: g }); hiddenCount += $$('.role', g).length; });
    } else if (groups.length > 1) {
      
      groups.slice(1).forEach((g) => { g.classList.add('group-hidden'); hiddenThings.push({ group: g }); hiddenCount += $$('.role', g).length; });
    }

    if (!hiddenCount) return;

    const expandText = () => t('expand') + ' ' + t('moreWord') + ' ' + plural(hiddenCount, t('skillOne'));
    const moreBtn = el('button', { class: 'skills-more', type: 'button', 'aria-expanded': 'false' }, [
      el('span', { class: 'skills-more-plus', text: '+' + hiddenCount }),
      el('span', { class: 'skills-more-text', text: expandText() }),
      el('span', { class: 'skills-more-arrow', text: '▾', 'aria-hidden': 'true' })
    ]);
    moreBtn.addEventListener('click', () => {
      const expanded = moreBtn.getAttribute('aria-expanded') === 'true';
      hiddenThings.forEach((h) => {
        if (h.role) h.role.classList.toggle('role-hidden', expanded);
        else h.group.classList.toggle('group-hidden', expanded);
      });
      moreBtn.setAttribute('aria-expanded', String(!expanded));
      moreBtn.querySelector('.skills-more-text').textContent = expanded ? expandText() : t('collapse');
      moreBtn.querySelector('.skills-more-arrow').textContent = expanded ? '▾' : '▴';
    });
    box.appendChild(moreBtn);
  }

  

  
  const TROPHY_MAP = [
    { test: /2 место|1 место|3 место|побед/i, emoji: '🥈', name: 'Serious Player' },
    { test: /финалист/i, emoji: '🏁', name: 'Finalist' },
    { test: /участник/i, emoji: '🌍', name: 'Explorer' },
    { test: /планета/i, emoji: '🌍', name: 'Explorer' },
    { test: /стажировк|intern/i, emoji: '💼', name: 'Internship' }
  ];

  function renderTrophies(c) {
    const box = $('#trophies');
    if (!box) return;
    box.innerHTML = '';
    const lang = currentLang();
    const groups = [
      { type: 'award', ru: 'Соревнования', en: 'Competitions' },
      { type: 'work', ru: 'Стажировки и работа', en: 'Internships & work' }
    ];
    const all = (c.experience || []).map((job) => Object.assign({}, job, {
      _type: job.type === 'work' ? 'work' : 'award'
    }));
    groups.forEach((g) => {
      const items = all.filter((j) => j._type === g.type);
      if (!items.length) return;
      const groupEl = el('div', { class: 'trophy-group' });
      groupEl.appendChild(el('h3', { text: lang === 'en' ? g.en : g.ru }));
      const shelf = el('div', { class: 'trophies trophies-shelf' });
      groupEl.appendChild(shelf);
      box.appendChild(groupEl);
      items.forEach((job) => renderTrophyItem(shelf, job, lang));
    });
    initTrophyTips(box);
  }

  function renderTrophyItem(box, job, lang) {
      const company = pick(job.company, job.companyEn);
      const role = pick(job.role, job.roleEn);
      const description = pick(job.description || '', job.descriptionEn);
      const matched = TROPHY_MAP.find((m) => m.test.test(job.role || '')) ||
                      { emoji: '🏆', name: role || 'Achievement' };
      const year = job.from || '';

      
      let visual;
      if (job.image) {
        visual = el('img', {
          class: 'trophy-img',
          src: job.image,
          alt: company || matched.name,
          loading: 'lazy',
          width: '48', height: '48'
        });
      } else {
        visual = el('span', { class: 'trophy-emoji', text: matched.emoji });
      }

      
      
      const isLink = !!(job.link && job.link.trim());
      const makeBody = () => {
        const text = el('span', { class: 'trophy-text' }, [
          el('span', { class: 'trophy-name', text: company || matched.name }),
          role ? el('span', { class: 'trophy-role', text: role }) : null,
          year ? el('span', { class: 'trophy-year', text: year }) : null
        ].filter(Boolean));
        return [
          visual,
          text,
          description ? el('span', { class: 'trophy-tip', text: description }) : null
        ].filter(Boolean);
      };

      const goBtn = () => el('a', {
        class: 'trophy-go trophy-go-full',
        href: (job.link || '').trim(),
        target: '_blank', rel: 'noopener',
        'aria-label': (company || matched.name) + ' — перейти по ссылке'
      }, [
        el('span', { text: currentLang() === 'en' ? 'Open' : 'Перейти' }),
        el('span', { class: 'trophy-go-arrow', 'aria-hidden': 'true', text: '↗' })
      ]);

      if (isLink) {
        box.appendChild(el('div', { class: 'trophy trophy-has-go' }, [
          ...makeBody(),
          goBtn()
        ]));
      } else {
        const attrs = { class: 'trophy' };
        if (description) attrs.tabindex = '0';
        box.appendChild(el('div', attrs, makeBody()));
      }
  }

  function initTrophyTips(box) {
    box.querySelectorAll('.trophy').forEach((t) => {
      const tip = t.querySelector('.trophy-tip');
      if (!tip) return;
      t.addEventListener('mouseenter', () => {
        const vw = document.documentElement.clientWidth || window.innerWidth;
        if (!vw) return; 
        
        tip.style.transition = 'none';
        tip.style.visibility = 'hidden';
        const W = tip.getBoundingClientRect().width;
        tip.style.visibility = '';
        tip.style.transition = '';
        if (!W) return;
        const pad = 12;
        const tr = t.getBoundingClientRect();
        const center = tr.left + tr.width / 2;
        const left = center - W / 2;
        
        
        let nudge = 0;
        if (left < pad) nudge = pad - left;
        else if (left + W > vw - pad) nudge = (vw - pad) - (left + W);
        t.style.setProperty('--tip-nudge', nudge.toFixed(1) + 'px');
        
        tip.style.setProperty('--arrow-left', (W / 2 - nudge).toFixed(1) + 'px');
      }, { passive: true });
    });
  }

  

  function initSkillsCounter(c) {
    const box = $('#skills-counter');
    if (!box) return;
    const total = (c.skills || []).reduce((n, g) => n + (g.items || []).length, 0);
    if (!total) { box.hidden = true; return; }

    box.innerHTML = '';
    box.appendChild(el('span', { class: 'counter-num', id: 'counter-num', text: '0' }));
    
    box.appendChild(el('span', { class: 'counter-label', text: plural(total, t('techOne')) + ' ' + t('inStack') }));

    const num = box.querySelector('.counter-num');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !('IntersectionObserver' in window)) { num.textContent = String(total); return; }

    
    
    if (initSkillsCounter._io) initSkillsCounter._io.disconnect();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const duration = 900;
        const started = performance.now();
        const step = (now) => {
          const t = Math.min((now - started) / duration, 1);
          const eased = 1 - Math.pow(1 - t, 3); 
          num.textContent = String(Math.round(total * eased));
          if (t < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }, { threshold: 0.4 });
    initSkillsCounter._io = io;
    io.observe(box);
  }

  function plural(n, forms) {
    const mod10 = n % 10, mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return forms[0];
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return forms[1];
    return forms[2];
  }

  

  function initTicker(c) {
    const textNode = $('#ticker-text');
    if (!textNode) return;

    const socials = (c.socials || []).filter((s) => s.enabled).length;
    const skills = (c.skills || []).reduce((n, g) => n + (g.items || []).length, 0);
    const achievements = (c.experience || []).length;
    const awards = (c.experience || []).find((j) => /2 место|1 место|побед/i.test(j.role || ''));

    const items = [];
    if (awards) items.push(['<strong>' + escapeHtml(pick(awards.role, awards.roleEn)) + '</strong> — ' + escapeHtml(pick(awards.company, awards.companyEn))]);
    if (skills) items.push(['<strong>' + skills + '</strong> ' + plural(skills, t('techOne')) + ' ' + t('inStack')]);
    if (achievements) items.push(['<strong>' + achievements + '</strong> ' + plural(achievements, t('achOne')) + ' ' + t('byField')]);
    if (socials) items.push([t('writeAny') + ' <strong>' + socials + '</strong> ' + t('socialsWord')]);
    if (!items.length) { textNode.closest('.ticker').hidden = true; return; }

    
    let idx = 0;
    const show = () => {
      textNode.classList.add('fading');
      setTimeout(() => {
        textNode.innerHTML = items[idx % items.length][0];
        idx += 1;
        textNode.classList.remove('fading');
      }, 500);
    };
    textNode.innerHTML = items[0][0];
    idx = 1;
    if (initTicker._timer) clearInterval(initTicker._timer);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced && items.length > 1) {
      initTicker._timer = setInterval(show, 3000);
    }
    const pause = () => { if (initTicker._timer) { clearInterval(initTicker._timer); initTicker._timer = null; } };
    const resume = () => {
      if (reduced || initTicker._timer || items.length <= 1) return;
      initTicker._timer = setInterval(show, 3000);
    };
    const ticker = textNode.closest('.ticker');
    if (ticker) {
      ticker.addEventListener('mouseenter', pause);
      ticker.addEventListener('mouseleave', resume);
      ticker.addEventListener('focusin', pause);
      ticker.addEventListener('focusout', resume);
    }
  }

  

  
  function nickFromGitHubUrl(url) {
    if (!url || !url.includes('github.com/')) return '';
    let tail = url.split('github.com/')[1] || '';
    tail = tail.split('?')[0].split('#')[0];
    return tail.replace(/\/+$/, '').split('/')[0];
  }

  function githubLogin(c) {
    const site = (c && c.site) || {};
    if (site.githubLogin) return site.githubLogin;
    const pm = (c && c.projectsMore) || {};
    const fromPm = nickFromGitHubUrl(pm.url);
    if (fromPm) return fromPm;
    const gh = ((c && c.socials) || []).find((s) => s.icon === 'github' && (s.url || '').includes('github.com'));
    if (gh) return nickFromGitHubUrl(gh.url);
    return '';
  }

  async function initGitHub(c) {
    const section = $('#github');
    if (!section) return;

    if (c && c.site && c.site.githubEnabled === false) { section.hidden = true; hideDotnavPoint('github'); return; }
    const login = githubLogin(c);
    if (!login || login === 'username') { section.hidden = true; hideDotnavPoint('github'); return; }

    try {
      const res = await fetch('/api/github?u=' + encodeURIComponent(login));
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const gh = await res.json();
      if (!gh.ok) throw new Error(gh.error || 'not found');

      section.hidden = false;
      renderGitHub(section, gh, c);
    } catch (e) {
      renderGitHubFallback(section, login, c);
    }
  }

  function hideDotnavPoint(id) {
    const dot = document.querySelector('.dotnav-link[href="#' + id + '"]');
    if (dot) dot.remove();
  }

  function renderGitHubFallback(section, login, c) {
    const lang = currentLang();
    section.innerHTML = '';
    const pm = (c && c.projectsMore) || {};
    const url = 'https://github.com/' + login;
    const box = el('div', { class: 'gh-fallback' }, [
      el('span', { class: 'gh-fallback-icon', 'aria-hidden': 'true' }),
      el('div', { class: 'gh-fallback-text' }, [
        el('span', { class: 'gh-fallback-title', text: lang === 'en' ? 'GitHub profile' : 'Профиль на GitHub' }),
        el('span', { class: 'gh-fallback-sub', text: lang === 'en' ? 'Live activity requires the server API' : 'Живая статистика доступна при запущенном сервере' })
      ]),
      el('a', {
        class: 'btn btn-ghost btn-sm', href: url,
        target: '_blank', rel: 'noopener',
        text: '@' + login + ' ↗'
      })
    ]);
    box.querySelector('.gh-fallback-icon').appendChild(icon('github'));
    section.appendChild(box);
    section.hidden = false;
  }

  function renderGitHub(section, gh, c) {
    const lang = currentLang();

    
    const avatar = $('#gh-avatar');
    if (gh.avatar) { avatar.src = gh.avatar; avatar.hidden = false; } else avatar.hidden = true;
    $('#gh-followers').textContent = gh.followers;
    $('#gh-repos-count').textContent = gh.publicRepos;
    $('#gh-stars').textContent = gh.totalStars;
    const link = $('#gh-profile-link');
    link.href = gh.url;

    
    const box = $('#gh-heatmap');
    box.innerHTML = '';
    const today = new Date();
    
    const start = new Date(today);
    start.setDate(start.getDate() - 363);
    const dow = (start.getDay() + 6) % 7; 
    start.setDate(start.getDate() - dow);

    const cells = [];
    const d = new Date(start);
    for (let i = 0; i < 52 * 7; i++) {
      const iso = d.toISOString().slice(0, 10);
      const count = gh.activity[iso] || 0;
      const level = count === 0 ? 0 : count <= 2 ? 1 : count <= 4 ? 2 : count <= 6 ? 3 : 4;
      const cell = el('span', {
        class: 'gh-cell gh-l' + level,
        title: iso + ': ' + count + (lang === 'en' ? ' events' : ' событий')
      });
      cells.push(cell);
      d.setDate(d.getDate() + 1);
    }
    cells.forEach(cell => box.appendChild(cell));

    
    const reposBox = $('#gh-repos');
    reposBox.innerHTML = '';
    (gh.repos || []).forEach((r) => {
      reposBox.appendChild(el('a', { class: 'gh-repo', href: r.url, target: '_blank', rel: 'noopener' }, [
        el('span', { class: 'gh-repo-name', text: r.name }),
        r.desc ? el('span', { class: 'gh-repo-desc', text: r.desc }) : null,
        el('span', { class: 'gh-repo-meta' }, [
          el('span', { text: '⭐ ' + r.stars }),
          r.lang ? el('span', { text: r.lang }) : null
        ].filter(Boolean))
      ].filter(Boolean)));
    });
  }

  function renderProjects(c) {
    const grid = $('#projects-grid');
    grid.innerHTML = '';
    (c.projects || []).forEach((p) => {
      const title = pick(p.title, p.titleEn);
      const description = pick(p.description || '', p.descriptionEn);
      const cover = p.cover
        ? el('img', { class: 'project-cover', src: p.cover, alt: title || '', loading: 'lazy' })
        : el('div', { class: 'project-cover placeholder', text: initials(title) });

      const techBox = el('div', { class: 'project-tech' });
      (p.tech || []).forEach((t) => {
        const chip = el('span', { class: 'role' });
        const logo = typeof TECH_LOGOS !== 'undefined' && TECH_LOGOS.get(t);
        if (logo) {
          const box = el('span', { class: 'role-logo', 'aria-hidden': 'true', style: 'color:' + logo.color }, []);
          box.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="' + logo.path + '"/></svg>';
          chip.appendChild(box);
        } else {
          const icon = typeof SKILL_ICONS !== 'undefined' && SKILL_ICONS.get(t);
          const box = el('span', { class: 'role-logo', 'aria-hidden': 'true', style: 'color:' + (icon ? icon.color : 'var(--accent)') }, []);
          box.innerHTML = icon ? icon.svg : '';
          chip.appendChild(box);
        }
        chip.appendChild(el('span', { text: t }));
        techBox.appendChild(chip);
      });

      const linksBox = el('div', { class: 'project-links' });
      (p.links || []).forEach((l) => {
        const a = el('a', { href: l.url, target: '_blank', rel: 'noopener' }, [
          el('span', { text: l.label || l.url })
        ]);
        a.appendChild(icon('external'));
        linksBox.appendChild(a);
      });

      const card = el('div', { class: 'project-card', role: 'article' }, [
        cover,
        el('div', { class: 'project-body' }, [
          el('h3', { class: 'project-title', text: title || '' }),
          description ? el('p', { class: 'project-desc', text: description }) : null,
          techBox.children.length ? techBox : null,
          linksBox.children.length ? linksBox : null
        ].filter(Boolean))
      ].filter(Boolean));

      const primary = (p.links || [])[0];
      if (primary && primary.url) {
        card.classList.add('project-card-link');
        card.insertBefore(el('a', {
          class: 'project-stretch',
          href: primary.url,
          target: '_blank',
          rel: 'noopener',
          'aria-label': (title || 'Проект') + ' — открыть'
        }), card.firstChild);
      }
      grid.appendChild(card);
    });

    
    const more = $('#all-projects-link');
    const pm = c.projectsMore || {};
    if (pm.enabled && pm.url) {
      more.href = pm.url;
      more.textContent = pick(pm.label, pm.labelEn) || t('allProjects');
      more.hidden = false;
    } else {
      more.hidden = true;
    }
  }

  function renderContacts(c) {
    const box = $('#connections');
    box.innerHTML = '';

    
    (c.socials || []).filter((s) => s.enabled).forEach((s) => {
      const iconBox = el('span', { class: 'contact-icon' });
      iconBox.appendChild(icon(s.icon || 'external'));
      const name = { telegram: 'Telegram', github: 'GitHub', linkedin: 'LinkedIn', vk: 'VK', x: 'X', youtube: 'YouTube' }[s.icon] || (s.label || s.icon || 'Ссылка');
      box.appendChild(el('a', {
        class: 'contact-card', href: s.url, target: '_blank', rel: 'noopener',
        'aria-label': name + ' — ' + (s.label || '')
      }, [
        iconBox,
        el('span', { class: 'contact-name', text: name }),
        el('span', { class: 'contact-sub', text: s.label || '' })
      ]));
    });

    
    const contact = c.contact || {};
    const address = parseEmail(contact.email);
    if (!address) return;

    const iconBox = el('span', { class: 'contact-icon' });
    iconBox.appendChild(icon('mail'));
    const emailCard = el('button', {
      class: 'contact-card', type: 'button', id: 'email-copy',
      'aria-label': 'Скопировать e-mail: ' + address
    }, [
      iconBox,
      el('span', { class: 'contact-name', text: 'E-mail' }),
      el('span', { class: 'contact-sub', id: 'email-label', text: address }),
      el('span', { class: 'contact-hint', text: t('emailHint') })
    ]);
    box.appendChild(emailCard);

    emailCard.addEventListener('click', async () => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(address);
        } else {
          const ta = el('textarea');
          ta.value = address;
          ta.style.cssText = 'position:fixed;opacity:0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        toast(t('copied'));
      } catch (e) {
        toast(t('copyFail') + ': ' + address);
      }
    });
  }

  

  function renderMeta(c) {
    const seo = c.seo || {};
    const title = pick(seo.title, seo.titleEn) || (c.hero && pick(c.hero.name, c.hero.nameEn)) || t('profile');
    const description = pick(seo.description, seo.descriptionEn);
    document.title = title;
    const setMeta = (selector, attr, value) => {
      const node = $(selector);
      if (node && value) node.setAttribute(attr, value);
    };
    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', description);

    const hero = c.hero || {};
    if (hero.avatar) setMeta('meta[property="og:image"]', 'content', new URL(hero.avatar, location.href).href);

    if (c.site && c.site.accent) {
      document.documentElement.style.setProperty('--accent', c.site.accent);
    }
  }

  function renderFooter(c) {
    const year = new Date().getFullYear();
    const name = (c.hero && pick(c.hero.name, c.hero.nameEn)) || '';
    $('#footer-copy').textContent = `© ${year} ${name}`.trim();
    $('#footer-note').textContent = (c.site && c.site.footerNote) || '';
  }

  

  function initReveal() {
    const sections = $$('.card');
    if (!sections.length) return;

    
    sections.forEach((section) => {
      section.classList.add('reveal');
      const pills = $$('.fact-chip, .role, .timeline-card, .project-card', section);
      pills.forEach((pill, i) => pill.style.setProperty('--i', Math.min(i * 0.04, 0.6) + 's'));
    });

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !('IntersectionObserver' in window)) {
      sections.forEach((s) => s.classList.add('revealed'));
      return;
    }

    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('revealed');
        io.unobserve(entry.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });

    sections.forEach((s) => io.observe(s));
  }

  

  function initMagnetic() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(hover: hover)').matches) return; 

    const magnets = $$('.role, .fact-chip, .meta-chip');
    magnets.forEach((pill) => {
      pill.classList.add('magnetic');
      pill.addEventListener('mousemove', (e) => {
        
        
        const section = pill.closest('.reveal');
        if (section && !section.classList.contains('revealed')) return;
        const rect = pill.getBoundingClientRect();
        const dx = (e.clientX - rect.left - rect.width / 2) / rect.width;
        const dy = (e.clientY - rect.top - rect.height / 2) / rect.height;
        pill.style.transform = `translate(${dx * 6}px, ${dy * 4 - 2}px)`;
      });
      pill.addEventListener('mouseleave', () => {
        pill.style.transform = '';
      });
    });
  }

  

  function initBannerParallax() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const banner = $('#profile-banner');
    if (!banner) return;
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        if (y < 600) banner.style.transform = `translateY(${y * 0.25}px)`;
        ticking = false;
      });
    }, { passive: true });
  }

  

  function typeStatus(text) {
    const node = $('#status-text');
    if (!node || !text) return;
    const pill = $('#status-pill');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    
    const myToken = (typeStatus._token = (typeStatus._token || 0) + 1);
    if (reduced) { node.textContent = text; return; }

    pill.classList.add('typing'); 
    node.textContent = '';
    const cursor = el('span', { class: 'status-cursor' });
    let i = 0;
    const step = () => {
      if (myToken !== typeStatus._token) return; 
      node.textContent = text.slice(0, ++i);
      node.appendChild(cursor);
      if (i < text.length) setTimeout(step, 55 + Math.random() * 40);
      else pill.classList.remove('typing');
    };
    setTimeout(step, 400);
  }

  
  

  function initPreloader(username) {
    const preloader = $('#preloader');
    const cmd = $('#term-cmd');
    if (!preloader || !cmd) return;

    const name = username || 'dev';
    const command = 'whoami'; 
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const finish = () => {
      preloader.classList.add('done');
      setTimeout(() => preloader.remove(), 700);
    };

    if (reduced || !username) { finish(); return; }

    
    let i = 0;
    const type = () => {
      cmd.textContent = command.slice(0, ++i);
      if (i < command.length) setTimeout(type, 90);
      else setTimeout(() => { cmd.textContent = command + ' → ' + name; finish(); }, 350);
    };
    setTimeout(type, 150);
  }

  

  function initTypeTitles() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('IntersectionObserver' in window)) return;
    const sections = $$('.section-card');
    if (!sections.length) return;

    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const title = entry.target.querySelector('.card-title');
        io.unobserve(entry.target);
        if (!title || title.dataset.typed) return;
        title.dataset.typed = '1';

        
        const full = title.textContent;
        title.textContent = '';
        
        const prefix = '$ ';
        let i = 0;
        const caret = el('span', { class: 'title-caret', 'aria-hidden': 'true' });
        const step = () => {
          title.textContent = prefix + full.slice(0, i);
          title.appendChild(caret);
          if (i < full.length) {
            i += 1;
            setTimeout(step, 34 + Math.random() * 30);
          } else {
            
            setTimeout(() => caret.remove(), 2200);
          }
        };
        setTimeout(step, 120);
      });
    }, { threshold: 0.5 });
    sections.forEach((s) => io.observe(s));
  }

  

  
  const DOTNAV_SECTIONS = [
    { id: 'profile-card', ru: 'Профиль', en: 'Profile' },
    { id: 'about', ru: 'Обо мне', en: 'About' },
    { id: 'skills', ru: 'Навыки', en: 'Skills' },
    { id: 'experience', ru: 'Достижения и опыт', en: 'Achievements & experience' },
    { id: 'github', ru: 'GitHub', en: 'GitHub' },
    { id: 'projects', ru: 'Проекты', en: 'Projects' },
    { id: 'contacts', ru: 'Контакты', en: 'Contacts' }
  ];

  function initDotnav() {
    const nav = $('#dotnav');
    if (!nav) return;
    nav.innerHTML = '';
    const lang = currentLang();

    DOTNAV_SECTIONS.forEach((s) => {
      const title = s[lang] || s.ru;
      nav.appendChild(el('a', {
        class: 'dotnav-link', href: '#' + s.id, 'data-title': title,
        'aria-label': title
      }));
    });

    
    if (!('IntersectionObserver' in window)) return;
    const links = $$('.dotnav-link', nav);
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const idx = DOTNAV_SECTIONS.findIndex((s) => s.id === entry.target.id);
        links.forEach((l, i) => l.classList.toggle('active', i === idx));
      });
    }, { rootMargin: '-40% 0px -55% 0px' });
    DOTNAV_SECTIONS.forEach((s) => {
      const node = document.getElementById(s.id);
      if (node) io.observe(node);
    });
  }

  

  function currentLang() {
    try { return localStorage.getItem('lang') || 'ru'; } catch (e) { return 'ru'; }
  }

  function setLang(lang) {
    try { localStorage.setItem('lang', lang); } catch (e) {  }
    document.documentElement.lang = lang;
    
    const c = window.__siteContent || {};
    renderStaticTexts(c);
    renderTopbarSocials(c);
    renderProfile(c);
    renderAbout(c);
    renderSkills(c);
    renderTrophies(c);
    renderProjects(c);
    renderContacts(c);
    renderFooter(c);
    renderMeta(c);
    initSkillsCounter(c);
    initTicker(c);
    initDotnav();
    paintLangBtn();
    
    if (c.hero) {
      const statusText = pick(c.hero.statusText, c.hero.statusTextEn);
      if (statusText) typeStatus(statusText);
    }
  }

  function paintLangBtn() {
    const btn = $('#lang-toggle');
    if (!btn) return;
    const lang = currentLang();
    btn.textContent = lang === 'ru' ? 'EN' : 'RU';
    btn.setAttribute('aria-label', lang === 'ru' ? 'Switch to English' : 'Переключить на русский');
  }

  
  function pick(ru, en) {
    const lang = currentLang();
    if (lang === 'en' && typeof en === 'string' && en.trim()) return en;
    return ru;
  }

  
  const UI = {
    contactBtn: { ru: 'Связаться', en: 'Contact me' },
    resume: { ru: 'Резюме', en: 'Resume' },
    contactsHint: { ru: 'Быстрее всего отвечаю в мессенджерах.', en: 'Messengers are the fastest way to reach me.' },
    finaleTitle: { ru: 'Доскроллил до конца?<br>Ты уже знаешь обо мне больше, чем половина HR.', en: 'Scrolled all the way?<br>You already know me better than half of the HRs.' },
    finaleSub: { ru: 'Осталось нажать одну кнопку — я отвечаю быстро.', en: 'One button left — I reply fast.' },
    finaleBtn: { ru: 'Написать мне', en: 'Message me' },
    emailHint: { ru: 'нажмите, чтобы скопировать', en: 'click to copy' },
    copied: { ru: 'Адрес скопирован', en: 'Address copied' },
    copyFail: { ru: 'Не удалось скопировать', en: 'Copy failed' },
    allProjects: { ru: 'Все проекты на GitHub', en: 'All projects on GitHub' },
    inStack: { ru: 'в стеке', en: 'in stack' },
    byField: { ru: 'по ИБ и разработке', en: 'in security & dev' },
    writeAny: { ru: 'Пишите в любую из', en: 'Reach me via any of' },
    socialsWord: { ru: 'соцсетей', en: 'messengers' },
    expand: { ru: 'Раскрыть', en: 'Show' },
    moreWord: { ru: 'ещё', en: 'more' },
    collapse: { ru: 'Свернуть', en: 'Show less' },
    aboutTitle: { ru: 'Обо мне', en: 'About me' },
    skillsTitle: { ru: 'Навыки', en: 'Skills' },
    achTitle: { ru: 'Достижения и опыт', en: 'Achievements & experience' },
    projectsTitle: { ru: 'Проекты', en: 'Projects' },
    ghTitle: { ru: 'Активность на GitHub', en: 'GitHub activity' },
    ghFollowers: { ru: 'подписчиков', en: 'followers' },
    ghRepos: { ru: 'репозиториев', en: 'repos' },
    ghStars: { ru: 'звёзд', en: 'stars' },
    ghProfile: { ru: 'Профиль', en: 'Profile' },
    contactsTitle: { ru: 'Контакты', en: 'Contacts' },
    cookieTitle: { ru: 'Аналитика посещений', en: 'Visit analytics' },
    cookieText: { ru: 'Мы используем Яндекс Метрику, чтобы понять, насколько сайт удобен и полезен.', en: 'We use Yandex Metrika to see how useful and convenient the site is.' },
    cookieAccept: { ru: 'Принять', en: 'Accept' },
    cookieDecline: { ru: 'Отклонить', en: 'Decline' },
    skillOne: { ru: ['навык', 'навыка', 'навыков'], en: ['skill', 'skills', 'skills'] },
    techOne: { ru: ['технология', 'технологии', 'технологий'], en: ['tech', 'techs', 'techs'] },
    achOne: { ru: ['достижение', 'достижения', 'достижений'], en: ['achievement', 'achievements', 'achievements'] },
    profile: { ru: 'Профиль', en: 'Profile' }
  };

  function t(key) {
    const item = UI[key];
    if (!item) return '';
    return item[currentLang()] || item.ru;
  }

  
  function renderStaticTexts(c) {
    const lang = currentLang();
    $('#contact-btn').textContent = t('contactBtn');
    const resume = $('#resume-btn');
    resume.textContent = (c.resume && (lang === 'en' ? c.resume.labelEn : c.resume.label)) || t('resume');
    document.querySelector('.section-hint').textContent = t('contactsHint');
    document.querySelector('.finale-title').innerHTML = t('finaleTitle');
    document.querySelector('.finale-sub').textContent = t('finaleSub');
    $('#finale-btn').querySelector('span').textContent = t('finaleBtn');
    
    document.querySelectorAll('[data-i18n]').forEach((node) => {
      node.textContent = t(node.dataset.i18n);
    });

    $('#topbar-name').textContent = (c.hero && pick(c.hero.username ? '@' + c.hero.username : c.hero.name, c.hero.usernameEn ? '@' + c.hero.usernameEn : null)) || t('profile');

    const banner = $('#cookie-banner');
    if (banner && !banner.hidden) {
      $('#cookie-text').textContent = t('cookieText');
      $('#cookie-accept').textContent = t('cookieAccept');
      $('#cookie-decline').textContent = t('cookieDecline');
      banner.setAttribute('aria-label', t('cookieTitle'));
    }
  }

  

  async function boot() {
    initTheme();

    let content = {};
    try {
      
      
      const res = await fetch('content.json', { cache: 'default' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      content = await res.json();
    } catch (err) {
      console.error('Не удалось загрузить content.json:', err);
    }
    
    window.__siteContent = content;
    document.documentElement.lang = currentLang();

    renderMeta(content);
    renderStaticTexts(content);
    renderTopbarSocials(content);
    renderProfile(content);
    renderAbout(content);
    renderSkills(content);
    renderTrophies(content);
    renderProjects(content);
    renderContacts(content);
    renderFooter(content);

    initPreloader(content.hero && content.hero.username);
    initGitHub(content);
    initMetrika(content);   
    initSkillsCounter(content);
    initTicker(content);
    initReveal();
    initMagnetic();
    initBannerParallax();
    initTypeTitles();
    initTopbarScroll();
    initDotnav();
    paintLangBtn();
    const langBtn = $('#lang-toggle');
    if (langBtn) langBtn.addEventListener('click', () => setLang(currentLang() === 'ru' ? 'en' : 'ru'));
    if (content.hero && content.hero.statusText) typeStatus(pick(content.hero.statusText, content.hero.statusTextEn));

    
    $('#contact-btn').addEventListener('click', () => {
      $('#contacts').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    
    if ('serviceWorker' in navigator &&
        (location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('/sw.js').catch(function (err) {
        console.log('SW: не зарегистрирован', err);
      });
    }

    
    const tgHandle = content.hero && content.hero.username ? '@' + content.hero.username : '';
    const style = 'color: #7c6cf0; font-weight: bold; font-size: 14px;';
    console.log(
      '%c┌─────────────────────────────────────┐\n' +
      '│                                     │\n' +
      '│   Ты заглянул в консоль?            │\n' +
      '│   Ищешь баги или просто любопытно?  │\n' +
      '│                                     │\n' +
      '│   Багов нет, но есть идея →         │\n' +
      '│   ' + (tgHandle || 'Telegram') + '                        │\n' +
      '│                                     │\n' +
      '└─────────────────────────────────────┘',
      style
    );
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
