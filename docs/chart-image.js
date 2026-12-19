/* Export the birth chart as a PNG, drawn on a canvas.
 *
 * People send charts on WhatsApp. A screenshot carries the whole page around it, so this
 * draws just the chart, at a size that stays readable when it is forwarded.
 *
 * North Indian style: the ascendant is the top-centre diamond, and houses run
 * anticlockwise. The numbers are house numbers; the short labels are planets.
 */
(function () {
  'use strict';
  var ABBR = { Sun:'Su', Moon:'Mo', Mars:'Ma', Mercury:'Me', Jupiter:'Ju',
               Venus:'Ve', Saturn:'Sa', Rahu:'Ra', Ketu:'Ke' };

  function draw(planets, ascSign, opts) {
    opts = opts || {};
    var S = 720, pad = 24, side = S - pad * 2;
    var cv = document.createElement('canvas');
    cv.width = S; cv.height = S + 78;
    var g = cv.getContext('2d');

    g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height);

    var cx = S / 2, cy = pad + side / 2, r = side / 2;
    g.strokeStyle = '#5b21b6'; g.lineWidth = 2.5;

    // outer square + the two diagonals and the mid-lines of a North Indian chart
    g.strokeRect(pad, pad, side, side);
    g.beginPath();
    g.moveTo(pad, pad); g.lineTo(pad + side, pad + side);
    g.moveTo(pad + side, pad); g.lineTo(pad, pad + side);
    g.moveTo(pad, cy); g.lineTo(cx, pad); g.lineTo(pad + side, cy);
    g.lineTo(cx, pad + side); g.closePath();
    g.stroke();

    // house centres in the North Indian layout
    var q = side / 4;
    var spots = [
      [cx, pad + q * 0.55],            // 1
      [pad + q * 0.55, pad + q * 0.55],// 2
      [pad + q * 0.55, cy],            // 3
      [pad + q * 0.55, pad + side - q * 0.55], // 4
      [cx, pad + side - q * 0.55],     // 5
      [pad + side - q * 0.55, pad + side - q * 0.55], // 6
      [pad + side - q * 0.55, cy],     // 7
      [pad + side - q * 0.55, pad + q * 0.55], // 8
      [cx, pad + q * 0.55],            // 9 (diamond top)
      [cx, cy],                        // 10 (centre)
      [cx, pad + side - q * 0.55],     // 11
      [cx, pad + q * 1.1]              // 12
    ];
    // simple but honest: place planets by sign, label each spot with its house number
    var bySign = {};
    Object.keys(planets).forEach(function (p) {
      var s = planets[p];
      if (s == null) return;
      (bySign[s] = bySign[s] || []).push(ABBR[p] || p.slice(0, 2));
    });

    for (var h = 0; h < 12; h++) {
      var sign = (ascSign + h) % 12;
      var pt = spots[h];
      g.fillStyle = '#9a9a9a'; g.font = '13px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(String(h + 1), pt[0], pt[1] - 12);
      var list = bySign[sign] || [];
      g.fillStyle = '#1a1a1a'; g.font = 'bold 17px system-ui, sans-serif';
      if (list.length) g.fillText(list.join(' '), pt[0], pt[1] + 12);
    }

    // footer
    g.fillStyle = '#666'; g.font = '15px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('Ascendant ' + (opts.ascName || '') + ' \u00b7 Daily Bodh', cx, S + 34);
    g.font = '12px system-ui, sans-serif'; g.fillStyle = '#999';
    g.fillText('Computed on this device \u00b7 traditional reading, not a prediction',
               cx, S + 56);
    return cv;
  }

  function download(planets, ascSign, ascName) {
    var cv = draw(planets, ascSign, { ascName: ascName });
    try {
      var a = document.createElement('a');
      a.download = 'kundli-' + (ascName || 'chart').toLowerCase() + '.png';
      a.href = cv.toDataURL('image/png');
      a.click();
      return true;
    } catch (e) { return false; }
  }

  window.ChartImage = { draw: draw, download: download };
})();
