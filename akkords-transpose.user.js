// ==UserScript==
// @name         akkords.pro — транспонирование аккордов
// @namespace    akkords-transpose
// @version      1.2.0
// @description  Кнопки −/+ для сдвига аккордов на полтона, перерисовка аппликатур и запоминание шрифта на akkords.pro
// @homepageURL  https://github.com/EvgeniyListyuk/akkords.pro-
// @updateURL    https://raw.githubusercontent.com/EvgeniyListyuk/akkords.pro-/main/akkords-transpose.user.js
// @downloadURL  https://raw.githubusercontent.com/EvgeniyListyuk/akkords.pro-/main/akkords-transpose.user.js
// @match        https://akkords.pro/*
// @run-at       document-idle
// @grant        none
// ==/UserScript==

(function () {
	'use strict';

	if (window.__akpTranspose) return;
	window.__akpTranspose = true;

	var chordsEl = document.querySelector('p.chords, .chords');
	if (!chordsEl) return;

	/* ---------- Ноты ---------- */

	var SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
	var FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
	var BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11 };

	// Буква, знак, «хвост» (m, 7, sus4…), бас через /
	var CHORD_RE = /^([A-H])([#b♯♭]?)([^\/\s]*)(?:\/([A-H])([#b♯♭]?))?$/;
	var SUFFIX_RE = /^(?:m|min|maj|dim|aug|sus|add|M|\d|\+|-|\(|\)|#|b|♯|♭|°|ø|\.|,)*$/;

	function pcOf(letter, acc) {
		var n = BASE[letter];
		if (acc === '#' || acc === '♯') n += 1;
		if (acc === 'b' || acc === '♭') n -= 1;
		return (n + 12) % 12;
	}

	function parseChord(tok) {
		var m = CHORD_RE.exec(tok);
		if (!m || !SUFFIX_RE.test(m[3])) return null;
		return {
			root: pcOf(m[1], m[2]),
			suffix: m[3],
			bass: m[4] ? pcOf(m[4], m[5]) : null,
			usesH: m[1] === 'H' || m[4] === 'H'
		};
	}

	var spans = Array.prototype.slice.call(chordsEl.querySelectorAll('span'));
	spans.forEach(function (s) { s.setAttribute('data-akp-orig', s.textContent); });

	// Как писать ноты: бемолями, если в оригинале они есть; H — если сайт пишет H
	var allText = spans.map(function (s) { return s.textContent; }).join(' ');
	var tokensAll = allText.split(/\s+/).filter(Boolean).map(parseChord).filter(Boolean);
	var useFlats = /(^|\s)[A-H]b/.test(allText) && !/(^|\s)[A-H]#/.test(allText);
	var useH = tokensAll.some(function (c) { return c.usesH; });

	function noteName(pc) {
		var n = (useFlats ? FLAT : SHARP)[(pc + 12) % 12];
		if (useH && n === 'B') n = 'H';
		return n;
	}

	function chordName(c, t) {
		var s = noteName(c.root + t) + c.suffix;
		if (c.bass !== null) s += '/' + noteName(c.bass + t);
		return s;
	}

	/* ---------- Транспонирование строки с сохранением выравнивания ---------- */

	function transposeLine(line, t) {
		if (!t) return line;
		var out = '';
		var re = /\S+/g, m;
		while ((m = re.exec(line))) {
			var tok = m[0];
			var c = parseChord(tok);
			var nt = c ? chordName(c, t) : tok;
			if (out.length < m.index) {
				out += new Array(m.index - out.length + 1).join(' ');
			} else if (out.length > 0 && !/\s$/.test(out)) {
				out += ' ';
			}
			out += nt;
		}
		// хвостовые пробелы оригинала
		var tail = /\s*$/.exec(line)[0];
		return out + tail;
	}

	/* ---------- Аппликатуры ---------- */

	// Струны от 6-й к 1-й: E A D G B E
	var OPEN = [4, 9, 2, 7, 11, 4];
	var X = 'x'; // струна не играет

	// Открытые аккорды: [лады], [пальцы]
	var OPEN_SHAPES = {
		'C': [[X, 3, 2, 0, 1, 0], [0, 3, 2, 0, 1, 0]],
		'D': [[X, X, 0, 2, 3, 2], [0, 0, 0, 1, 3, 2]],
		'E': [[0, 2, 2, 1, 0, 0], [0, 2, 3, 1, 0, 0]],
		'G': [[3, 2, 0, 0, 0, 3], [2, 1, 0, 0, 0, 3]],
		'A': [[X, 0, 2, 2, 2, 0], [0, 0, 2, 3, 4, 0]],
		'Am': [[X, 0, 2, 2, 1, 0], [0, 0, 2, 3, 1, 0]],
		'Dm': [[X, X, 0, 2, 3, 1], [0, 0, 0, 2, 3, 1]],
		'Em': [[0, 2, 2, 0, 0, 0], [0, 2, 3, 0, 0, 0]],
		'C7': [[X, 3, 2, 3, 1, 0], [0, 3, 2, 4, 1, 0]],
		'D7': [[X, X, 0, 2, 1, 2], [0, 0, 0, 2, 1, 3]],
		'E7': [[0, 2, 0, 1, 0, 0], [0, 2, 0, 1, 0, 0]],
		'G7': [[3, 2, 0, 0, 0, 1], [3, 2, 0, 0, 0, 1]],
		'A7': [[X, 0, 2, 0, 2, 0], [0, 0, 2, 0, 3, 0]],
		'B7': [[X, 2, 1, 2, 0, 2], [0, 2, 1, 3, 0, 4]],
		'Am7': [[X, 0, 2, 0, 1, 0], [0, 0, 2, 0, 1, 0]],
		'Em7': [[0, 2, 0, 0, 0, 0], [0, 2, 0, 0, 0, 0]],
		'Dm7': [[X, X, 0, 2, 1, 1], [0, 0, 0, 2, 1, 1]],
		'Cmaj7': [[X, 3, 2, 0, 0, 0], [0, 3, 2, 0, 0, 0]],
		'Fmaj7': [[X, X, 3, 2, 1, 0], [0, 0, 3, 2, 1, 0]],
		'Gmaj7': [[3, 2, 0, 0, 0, 2], [3, 2, 0, 0, 0, 1]],
		'Amaj7': [[X, 0, 2, 1, 2, 0], [0, 0, 2, 1, 3, 0]],
		'Dmaj7': [[X, X, 0, 2, 2, 2], [0, 0, 0, 1, 1, 1]],
		'Asus4': [[X, 0, 2, 2, 3, 0], [0, 0, 1, 2, 3, 0]],
		'Dsus4': [[X, X, 0, 2, 3, 3], [0, 0, 0, 1, 3, 4]],
		'Esus4': [[0, 2, 2, 2, 0, 0], [0, 2, 3, 4, 0, 0]],
		'Asus2': [[X, 0, 2, 2, 0, 0], [0, 0, 1, 2, 0, 0]],
		'Dsus2': [[X, X, 0, 2, 3, 0], [0, 0, 0, 1, 3, 0]],
		'C6': [[X, 3, 2, 2, 1, 0], [0, 4, 2, 3, 1, 0]],
		'Am6': [[X, 0, 2, 2, 1, 2], [0, 0, 2, 3, 1, 4]],
		'Cadd9': [[X, 3, 2, 0, 3, 0], [0, 2, 1, 0, 3, 0]],
		'Emaj7': [[0, 2, 1, 1, 0, 0], [0, 3, 1, 2, 0, 0]],
		'E9': [[0, 2, 0, 1, 0, 2], [0, 2, 0, 1, 0, 4]],
		'Adim': [[X, 0, 1, 2, 1, X], [0, 0, 1, 3, 2, 0]],
		'Am9': [[X, 0, 5, 5, 5, 7], [0, 0, 1, 1, 1, 3]]
	};

	// Подвижные формы: смещение лада от баррэ (X — не играть), пальцы
	var MOVABLE = {
		'': { E: [[0, 2, 2, 1, 0, 0], [1, 3, 4, 2, 1, 1]], A: [[X, 0, 2, 2, 2, 0], [0, 1, 2, 3, 4, 1]] },
		'm': { E: [[0, 2, 2, 0, 0, 0], [1, 3, 4, 1, 1, 1]], A: [[X, 0, 2, 2, 1, 0], [0, 1, 3, 4, 2, 1]] },
		'7': { E: [[0, 2, 0, 1, 0, 0], [1, 3, 1, 2, 1, 1]], A: [[X, 0, 2, 0, 2, 0], [0, 1, 3, 1, 4, 1]] },
		'm7': { E: [[0, 2, 0, 0, 0, 0], [1, 3, 1, 1, 1, 1]], A: [[X, 0, 2, 0, 1, 0], [0, 1, 3, 1, 2, 1]] },
		'maj7': { E: [[0, X, 1, 1, 0, X], [1, 0, 3, 4, 2, 0]], A: [[X, 0, 2, 1, 2, 0], [0, 1, 3, 2, 4, 1]] },
		'sus4': { E: [[0, 2, 2, 2, 0, 0], [1, 2, 3, 4, 1, 1]], A: [[X, 0, 2, 2, 3, 0], [0, 1, 2, 3, 4, 1]] },
		'sus2': { A: [[X, 0, 2, 2, 0, 0], [0, 1, 3, 4, 1, 1]] },
		'6': { A: [[X, 0, 2, 2, 2, 2], [0, 1, 3, 3, 3, 3]] },
		'm6': { E: [[0, 2, 2, 0, 2, 0], [1, 3, 4, 1, 2, 1]] },
		'dim': { A: [[X, 0, 1, 2, 1, X], [0, 1, 2, 4, 3, 0]] },
		'aug': { E: [[0, 3, 2, 1, 1, X], [1, 4, 3, 2, 2, 0]] },
		'5': { E: [[0, 2, 2, X, X, X], [1, 3, 4, 0, 0, 0]], A: [[X, 0, 2, 2, X, X], [0, 1, 3, 4, 0, 0]] },
		'add9': { A: [[X, 0, 2, 4, 2, 0], [0, 1, 2, 4, 3, 1]] },
		'9': { E: [[0, 2, 0, 1, 0, 2], [1, 3, 1, 2, 1, 4]], A: [[X, 0, -1, 0, 0, 0], [0, 2, 1, 3, 3, 3]] }
	};

	var SUFFIX_ALIAS = {
		'': '', 'M': '', 'maj': '',
		'm': 'm', 'min': 'm', '-': 'm',
		'7': '7', 'm7': 'm7', 'min7': 'm7', '-7': 'm7',
		'maj7': 'maj7', 'M7': 'maj7',
		'sus4': 'sus4', 'sus': 'sus4', 'sus2': 'sus2',
		'6': '6', 'm6': 'm6', 'dim': 'dim', '°': 'dim', 'dim7': 'dim',
		'aug': 'aug', '+': 'aug', '5': '5', 'add9': 'add9', '9': '9'
	};

	function shapeFor(root, suffix) {
		var q = SUFFIX_ALIAS[suffix];
		if (q === undefined) return null;
		var key = SHARP[root] + q;
		if (OPEN_SHAPES[key]) return { frets: OPEN_SHAPES[key][0], fingers: OPEN_SHAPES[key][1] };
		var forms = MOVABLE[q];
		if (!forms) return null;
		var best = null;
		['E', 'A'].forEach(function (f) {
			if (!forms[f]) return;
			var base = (root - (f === 'E' ? 4 : 9) + 12) % 12;
			var rel = forms[f][0];
			// нужен лад ≥ 1, и смещения вниз (−1) не должны уйти за порожек
			var min = Math.min.apply(null, rel.filter(function (v) { return v !== X; }));
			if (base + min < 1) base += 12;
			if (!best || base < best.base) best = { base: base, form: forms[f] };
		});
		if (!best) return null;
		return {
			frets: best.form[0].map(function (v) { return v === X ? X : v + best.base; }),
			fingers: best.form[1].slice()
		};
	}

	var SVGNS = 'http://www.w3.org/2000/svg';
	var BLUE = '#2a8bd5';
	var INK = '#111';

	function el(tag, attrs, text) {
		var e = document.createElementNS(SVGNS, tag);
		for (var k in attrs) e.setAttribute(k, attrs[k]);
		if (text !== undefined) e.textContent = text;
		return e;
	}

	function drawChord(name, c) {
		var shape = shapeFor(c.root, c.suffix);
		var W = 210, H = 340, x0 = 30, sx = 30, top = 88, sy = 44, rows = 5;
		var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, 'class': 'akp-diagram', role: 'img', 'aria-label': 'Аппликатура ' + name });
		var font = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
		svg.appendChild(el('text', { x: x0 + sx * 2.5, y: 34, 'text-anchor': 'middle', 'font-size': 32, 'font-weight': 800, 'font-family': font, fill: INK }, name));

		// Сетка
		svg.appendChild(el('rect', { x: x0 - 3, y: top - 16, width: sx * 5 + 6, height: 18, rx: 7, fill: INK }));
		for (var i = 0; i < 6; i++) svg.appendChild(el('line', { x1: x0 + i * sx, y1: top, x2: x0 + i * sx, y2: top + rows * sy, stroke: INK, 'stroke-width': 3 }));
		for (var r = 0; r <= rows; r++) svg.appendChild(el('line', { x1: x0, y1: top + r * sy, x2: x0 + 5 * sx, y2: top + r * sy, stroke: INK, 'stroke-width': 3 }));

		if (!shape) {
			svg.appendChild(el('text', { x: x0 + sx * 2.5, y: top + sy * 2.6, 'text-anchor': 'middle', 'font-size': 15, 'font-family': font, fill: '#666' }, 'нет схемы'));
			return svg;
		}

		var fretted = shape.frets.filter(function (f) { return f > 0; });
		// Есть открытые струны — схема от порожка; иначе (баррэ) — от первого зажатого лада, как на сайте
		var hasOpen = shape.frets.some(function (f) { return f === 0; });
		var start = hasOpen || !fretted.length ? 1 : Math.min.apply(null, fretted);
		svg.appendChild(el('text', { x: x0 + 5 * sx + 14, y: top + sy * 0.5 + 6, 'font-size': 17, 'font-family': font, fill: INK }, String(start)));

		function isRoot(stringIdx, fret) { return (OPEN[stringIdx] + fret) % 12 === c.root; }
		function cx(i) { return x0 + i * sx; }
		function cy(f) { return top + (f - start + 0.5) * sy; }
		function dot(i, f, finger) {
			svg.appendChild(el('circle', { cx: cx(i), cy: cy(f), r: 12, fill: isRoot(i, f) ? BLUE : INK }));
			if (finger) svg.appendChild(el('text', { x: cx(i), y: cy(f) + 5, 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 700, 'font-family': font, fill: '#fff' }, String(finger)));
		}

		// Баррэ: палец 1 на нескольких струнах одного лада
		var barreStrings = [];
		shape.fingers.forEach(function (fg, i) { if (fg === 1 && shape.frets[i] > 0) barreStrings.push(i); });
		var barre = null;
		if (barreStrings.length > 1) {
			var bf = shape.frets[barreStrings[0]];
			if (barreStrings.every(function (i) { return shape.frets[i] === bf; })) {
				barre = { from: barreStrings[0], to: barreStrings[barreStrings.length - 1], fret: bf };
				svg.appendChild(el('rect', { x: cx(barre.from) - 12, y: cy(bf) - 12, width: cx(barre.to) - cx(barre.from) + 24, height: 24, rx: 12, fill: INK }));
				dot(barre.from, bf, 1);
				dot(barre.to, bf, 1);
			}
		}

		shape.frets.forEach(function (f, i) {
			var mx = cx(i), my = top - 30;
			if (f === X) {
				svg.appendChild(el('path', { d: 'M' + (mx - 7) + ' ' + (my - 7) + 'L' + (mx + 7) + ' ' + (my + 7) + 'M' + (mx + 7) + ' ' + (my - 7) + 'L' + (mx - 7) + ' ' + (my + 7), stroke: INK, 'stroke-width': 3, 'stroke-linecap': 'round' }));
			} else if (f === 0) {
				svg.appendChild(el('circle', { cx: mx, cy: my, r: 8, fill: 'none', stroke: isRoot(i, 0) ? BLUE : INK, 'stroke-width': 3 }));
			} else if (!(barre && i >= barre.from && i <= barre.to && f === barre.fret)) {
				dot(i, f, shape.fingers[i]);
			} else if (i !== barre.from && i !== barre.to && isRoot(i, f)) {
				// корневая нота внутри баррэ — без кружка, как на сайте
			}
			if (f !== X) {
				svg.appendChild(el('text', { x: mx, y: top + rows * sy + 24, 'text-anchor': 'middle', 'font-size': 13, 'font-family': font, fill: INK }, noteName(OPEN[i] + f)));
			}
		});
		return svg;
	}

	/* ---------- Блок аппликатур ---------- */

	function findFigure() {
		var h = document.querySelector('h2[id$="applikatury-akkordov"], h2[id*="applikatur"]');
		var n = h && h.nextElementSibling;
		while (n && !/^H2$/.test(n.tagName)) {
			if (n.matches('figure') && n.querySelector('img')) return n;
			n = n.nextElementSibling;
		}
		var wrap = chordsEl.closest('.entry-content') || document;
		return wrap.querySelector('figure.wp-block-image');
	}

	var figure = findFigure();
	var figImg = figure && figure.querySelector('img');
	var diagBox = null;
	if (figure) {
		diagBox = document.createElement('div');
		diagBox.className = 'akp-diagrams';
		diagBox.hidden = true;
		figure.insertBefore(diagBox, figure.querySelector('figcaption'));
	}

	function uniqueChords() {
		var seen = {}, list = [];
		spans.forEach(function (s) {
			s.getAttribute('data-akp-orig').split(/\s+/).forEach(function (tok) {
				var c = parseChord(tok);
				if (!c) return;
				var key = c.root + '|' + c.suffix + '|' + c.bass;
				if (!seen[key]) { seen[key] = 1; list.push(c); }
			});
		});
		return list;
	}
	var songChords = uniqueChords();

	function renderDiagrams(t) {
		if (!diagBox) return;
		if (!t) {
			diagBox.hidden = true;
			if (figImg) figImg.style.display = '';
			return;
		}
		diagBox.textContent = '';
		songChords.forEach(function (c) {
			var tc = { root: (c.root + t + 12) % 12, suffix: c.suffix, bass: c.bass };
			diagBox.appendChild(drawChord(chordName(c, t), tc));
		});
		diagBox.hidden = false;
		if (figImg) figImg.style.display = 'none';
	}

	/* ---------- Кнопки ---------- */

	var css = document.createElement('style');
	css.textContent = [
		'.akp-diagrams{display:flex;flex-wrap:wrap;justify-content:center;gap:8px 4%;margin:0 auto;}',
		'.akp-diagrams[hidden]{display:none;}',
		'.akp-diagram{width:21%;min-width:120px;height:auto;}',
		'@media (max-width:600px){.akp-diagram{width:30%;min-width:96px;}}',
		'.apx-song-tools .akp-transpose .apx-song-tools__value{min-width:44px;cursor:pointer;font-size:15px;}',
		'.apx-song-tools .akp-transpose .apx-song-tools__btn{font-size:24px;font-weight:600;color:var(--apx-st-ink,#1a202c);}',
		'.akp-transpose-label{font-size:13px;color:var(--apx-st-muted,#4a5568);padding:0 4px 0 10px;white-space:nowrap;}',
		'@media (max-width:480px){.akp-transpose-label{display:none;}',
		'.apx-song-tools{gap:6px;}',
		'.apx-song-tools .apx-song-tools__btn{width:32px;}',
		'.apx-song-tools .akp-transpose .apx-song-tools__value{min-width:30px;}}',
		'.akp-standalone{display:flex;justify-content:flex-end;margin-bottom:12px;}'
	].join('\n');
	document.head.appendChild(css);

	var pill = document.createElement('div');
	pill.className = 'apx-song-tools__pill akp-transpose';
	pill.innerHTML =
		'<span class="akp-transpose-label">Тон</span>' +
		'<button type="button" class="apx-song-tools__btn akp-down" title="На полтона ниже" aria-label="На полтона ниже">−</button>' +
		'<span class="apx-song-tools__value akp-value" title="Вернуть исходную тональность" aria-live="polite">0</span>' +
		'<button type="button" class="apx-song-tools__btn akp-up" title="На полтона выше" aria-label="На полтона выше">+</button>';

	var panel = document.querySelector('.apx-song-tools');
	if (panel) {
		var fonts = panel.querySelector('.apx-song-tools__fonts');
		panel.insertBefore(pill, fonts || null);
	} else {
		var holder = document.createElement('div');
		holder.className = 'apx-song-tools akp-standalone';
		holder.appendChild(pill);
		chordsEl.parentNode.insertBefore(holder, chordsEl);
	}

	var valueEl = pill.querySelector('.akp-value');
	var KEY = 'akp_transpose:' + location.pathname;
	var shift = 0;
	try { shift = parseInt(localStorage.getItem(KEY), 10) || 0; } catch (e) {}

	function apply() {
		spans.forEach(function (s) { s.textContent = transposeLine(s.getAttribute('data-akp-orig'), shift); });
		valueEl.textContent = shift > 0 ? '+' + shift : String(shift);
		renderDiagrams(shift);
		try {
			if (shift) localStorage.setItem(KEY, String(shift));
			else localStorage.removeItem(KEY);
		} catch (e) {}
	}

	function step(d) {
		shift += d;
		if (shift >= 12 || shift <= -12) shift = 0;
		apply();
	}

	pill.querySelector('.akp-down').addEventListener('click', function () { step(-1); });
	pill.querySelector('.akp-up').addEventListener('click', function () { step(1); });
	valueEl.addEventListener('click', function () { shift = 0; apply(); });

	apply();

	/* ---------- Запоминание размера шрифта (для каждой песни) ---------- */

	var FONT_KEY = 'akp_font:' + location.pathname;
	var fontDown = panel && panel.querySelector('.apx-song-tools__font--down');
	var fontUp = panel && panel.querySelector('.apx-song-tools__font--up');

	function currentFont() {
		return Math.round(parseFloat(getComputedStyle(chordsEl).fontSize));
	}

	if (fontDown && fontUp) {
		var defaultFont = currentFont();
		var restoring = false;

		// Восстанавливаем нажатиями на кнопки сайта, чтобы его счётчик размера не сбился
		var savedFont = 0;
		try { savedFont = parseInt(localStorage.getItem(FONT_KEY), 10) || 0; } catch (e) {}
		// Скрипт сайта может подключиться позже нашего: пока кнопки не реагируют, ждём и пробуем снова
		var waits = 0;
		function restoreFont() {
			var guard = 0;
			restoring = true;
			while (guard++ < 40 && currentFont() !== savedFont) {
				var before = currentFont();
				var btn = savedFont > before ? fontUp : fontDown;
				if (btn.disabled) break;
				btn.click();
				if (currentFont() === before) {
					restoring = false;
					if (waits++ < 50) setTimeout(restoreFont, 100);
					return;
				}
			}
			restoring = false;
		}
		if (savedFont && savedFont !== defaultFont) restoreFont();

		[fontDown, fontUp].forEach(function (b) {
			b.addEventListener('click', function () {
				if (restoring) return;
				// даём сайту применить новый размер, потом сохраняем
				setTimeout(function () {
					var size = currentFont();
					try {
						if (size === defaultFont) localStorage.removeItem(FONT_KEY);
						else localStorage.setItem(FONT_KEY, String(size));
					} catch (e) {}
				}, 0);
			});
		});
	}
})();
