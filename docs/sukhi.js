/* Daily Bodh — Sukhi: a scripture-grounded companion.
 *
 * You write what is on your mind. It reads the theme and answers with verses from
 * the Gita and the Upanishads, in plain language, with the reference so you can
 * check it.
 *
 * WHAT THIS IS NOT
 *
 * It is not an AI model, and it does not learn. There is no backend here — it is a
 * static site. What it does is match your words to a hand-written set of themes
 * and return the verses the tradition holds for that theme. That is honest and
 * useful; claiming otherwise would not be.
 *
 * It is also not a therapist. Anything that reads as crisis goes straight to
 * helplines instead of a verse.
 *
 *   <script src="sukhi.js"></script>
 */
(function () {
  'use strict';

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  /* ---------------------------------------------------------------- crisis */
  /* Checked first, and it overrides everything else. */
  var CRISIS = [
    'suicide', 'kill myself', 'killing myself', 'end my life', 'end it all',
    'want to die', 'wanna die', 'better off dead', 'no reason to live',
    'self harm', 'self-harm', 'cut myself', 'hurting myself', 'hurt myself',
    'overdose', 'hang myself', 'jump off'
  ];

  var HELPLINES = [
    { n: 'Tele-MANAS', d: 'Government of India, 24×7, free', p: '14416' },
    { n: 'KIRAN', d: 'Government of India, 24×7, 13 languages', p: '1800-599-0019' },
    { n: 'AASRA', d: 'Mumbai, 24×7', p: '+91-98204-66726' },
    { n: 'iCall', d: 'TISS Mumbai, Mon–Sat', p: '9152987821' }
  ];

  /* ---------------------------------------------------------------- themes */
  /* keywords are lowercase; matching is substring on the whole message */
  var THEMES = [
    {
      id: 'crisis', guard: true
    },
    {
      id: 'breakup',
      kw: ['breakup', 'break up', 'broke up', 'broken up', 'dumped', 'left me',
           'he left', 'she left', 'divorce', 'separation', 'patch up', 'patchup',
           'ex ', 'my ex', 'moved on'],
      title: 'When someone leaves',
      titleHi: 'जब कोई छोड़ जाता है',
      verses: [
        { ref: 'Gita 2.14',
          sa: 'मात्रास्पर्शास्तु कौन्तेय शीतोष्णसुखदुःखदाः',
          en: 'Pleasure and pain come and go like cold and heat. They are not permanent, and neither is this.',
          hi: 'सुख और दुख सर्दी-गर्मी की तरह आते-जाते हैं। न ये स्थायी हैं, न यह दर्द।' },
        { ref: 'Gita 2.47',
          sa: 'कर्मण्येवाधिकारस्ते मा फलेषु कदाचन',
          en: 'You have a right to your actions, not to their results. You could not control whether they stayed.',
          hi: 'तुम्हें कर्म पर अधिकार है, फल पर नहीं। वो रुकेंगे या नहीं, यह तुम्हारे हाथ में नहीं था।' }
      ],
      say: 'The text does not tell you the pain is unreal. It tells you the pain is a season, and that you were never holding the outcome. Grief after someone leaves is not a failure of faith — it is what a real attachment costs when it ends.',
      sayHi: 'गीता यह नहीं कहती कि दर्द झूठ है। वह कहती है कि दर्द एक मौसम है, और नतीजा कभी तुम्हारे हाथ में था ही नहीं।'
    },
    {
      id: 'loneliness',
      kw: ['lonely', 'alone', 'no one', 'nobody', 'isolated', 'by myself', 'akela'],
      title: 'When you feel alone',
      titleHi: 'जब अकेलापन लगे',
      verses: [
        { ref: 'Gita 6.29',
          sa: 'सर्वभूतस्थमात्मानं सर्वभूतानि चात्मनि',
          en: 'One who sees the self in all beings, and all beings in the self, is never truly alone.',
          hi: 'जो सब में अपने आप को और अपने में सब को देखता है, वह कभी अकेला नहीं होता।' },
        { ref: 'Isha Upanishad 1',
          sa: 'ईशावास्यमिदं सर्वं',
          en: 'All this — everything that exists — is inhabited. Nothing is empty of the whole.',
          hi: 'यह सब कुछ भरा हुआ है। कोई स्थान खाली नहीं है।' }
      ],
      say: 'Loneliness is usually the gap between the company you have and the company you can be honest with. The texts would say the deeper cure is learning to sit with yourself — not as a substitute for people, but so that being alone stops feeling like evidence of something wrong.',
      sayHi: 'अकेलापन अक्सर संग की कमी नहीं, ईमानदारी की कमी होता है। शास्त्र कहते हैं कि अपने साथ बैठना सीखो — लोगों के बदले में नहीं, बल्कि इसलिए कि अकेला होना कोई कमी न लगे।'
    },
    {
      id: 'anger',
      kw: ['angry', 'anger', 'rage', 'furious', 'hate him', 'hate her', 'hate them',
           'resentment', 'gussa', 'irritated'],
      title: 'When anger takes over',
      titleHi: 'जब गुस्सा काबू में हो',
      verses: [
        { ref: 'Gita 2.62–63',
          sa: 'क्रोधाद्भवति सम्मोहः',
          en: 'From anger comes confusion; from confusion, loss of memory; from that, loss of judgement. Anger ends in the wreckage of the mind.',
          hi: 'क्रोध से मोह, मोह से स्मृति नाश, और स्मृति नाश से बुद्धि नाश। क्रोध का अंत मन के खंडहर में होता है।' },
        { ref: 'Gita 3.37',
          sa: 'काम एष क्रोध एष रजोगुणसमुद्भवः',
          en: 'It is desire and anger, born of passion. Anger is what desire becomes when it is blocked.',
          hi: 'यह काम और क्रोध है। क्रोध वही है जो काम बन जाता है जब वह रोका जाता है।' }
      ],
      say: 'The Gita treats anger as a symptom, not a sin — usually a want that did not get met. The practical instruction is not to suppress it but to delay acting on it. Nothing wise has ever been said in the first minute of anger.',
      sayHi: 'गीता क्रोध को पाप नहीं, लक्षण मानती है — अक्सर कोई इच्छा जो पूरी नहीं हुई। उपाय दबाना नहीं, बल्कि उस पर कार्रवाई टालना है।'
    },
    {
      id: 'fear',
      kw: ['afraid', 'scared', 'fear', 'anxious', 'anxiety', 'panic', 'worried',
           'tension', 'nervous', 'darr'],
      title: 'When fear is loud',
      titleHi: 'जब डर तेज हो',
      verses: [
        { ref: 'Gita 2.47',
          sa: 'मा फलेषु कदाचन',
          en: 'Do not let the fruit be your motive. Fear is what happens when you need a particular result.',
          hi: 'फल ही उद्देश्य न बनाओ। डर वहां उपजता है जहां नतीजा की ज़रूरत होती है।' },
        { ref: 'Gita 4.7–8',
          sa: 'यदा यदा हि धर्मस्य ग्लानिर्भवति भारत',
          en: 'Whenever things decline, something comes to restore them. You are not holding this alone.',
          hi: 'जब जब धर्म की हानि होती है, उसे संभालने के लिए कुछ आता है। यह अकेले तुम्हारा बोझ नहीं है।' }
      ],
      say: 'Anxiety is usually the mind rehearsing an outcome it cannot control. The verse does not promise the outcome will be good — it removes the requirement that you guarantee it. That is a smaller ask, and it is the one that helps.',
      sayHi: 'चिंता अक्सर मन का उस नतीजे को दोहराना होता है जो हमारे हाथ में नहीं। श्लोक नतीजा अच्छा होने का वादा नहीं करता — वह गारंटी की शर्त हटा देता है।'
    },
    {
      id: 'worth',
      kw: ['worthless', 'failure', 'failed', 'useless', 'not good enough',
           'hate myself', 'stupid', 'loser', 'kuch nahi', 'good for nothing'],
      title: 'When you feel like nothing',
      titleHi: 'जब अपने आप को कम लगे',
      verses: [
        { ref: 'Gita 6.5',
          sa: 'उद्धरेदात्मनात्मानं नात्मानमवसादयेत्',
          en: 'Lift yourself by yourself. Do not let yourself fall. The self is its own friend, and its own enemy.',
          hi: 'अपने आप को ऊपर उठाओ। अपने आप को गिरने न दो। मन ही अपना मित्र है, और मन ही शत्र।' },
        { ref: 'Gita 2.45',
          sa: 'निर्द्वंद्वो नित्यसत्त्वस्थो',
          en: 'Rise above the pairs of opposites — praise and blame, success and failure.',
          hi: 'प्रशंसा और निंदा, सफलता और असफलता — इन जोड़ों से ऊपर उठो।' }
      ],
      say: 'The Gita says something unusually direct here: you are the one who has to lift yourself, and you are also the one talking yourself down. Both voices are yours. The second is not more honest than the first, only louder.',
      sayHi: 'गीता यहां सीधी बात कहती है: अपने आप को उठाना तुम्हें ही है, और अपने आप को गिराने वाले भी तुम्हीं हो। दोनों आवाज़ें तुम्हारी हैं।'
    },
    {
      id: 'love',
      kw: ['love', 'relationship', 'open relationship', 'open marriage', 'partner',
           'girlfriend', 'boyfriend', 'husband', 'wife', 'cheating', 'affair',
           'pyaar', 'dating'],
      title: 'On love and its conditions',
      titleHi: 'प्रेम और उसकी शर्तें',
      verses: [
        { ref: 'Gita 12.13',
          sa: 'अद्वेष्टा सर्वभूतानां मैत्रः करुण एव च',
          en: 'Without hatred for any being, friendly and compassionate — this is the shape of love that does not depend on return.',
          hi: 'किसी से द्वेष रहित, मैत्री और करुणा से भरा — यह वह प्रेम है जो बदले पर निर्भर नहीं है।' },
        { ref: 'Gita 2.71',
          sa: 'विहाय कामान् यः सर्वान् पुमांश्चरति निस्पृहः',
          en: 'One who moves through life without being owned by desire finds peace — not because desire is wrong, but because being owned by it is.',
          hi: 'जो सब इच्छाओं को त्यागकर निष्काम होकर चलता है, वह शांति पाता है।' }
      ],
      say: 'On open relationships or any arrangement you are weighing: the Gita does not legislate the form. It asks a harder question — whether you are being honest, whether anyone is being deceived, and whether desire is running you or you are choosing it. Those questions apply to every arrangement equally.',
      sayHi: 'किसी भी रिश्ते की शकल पर गीता कोई कानून नहीं देती। वह कठिन प्रश्न पूछती है — क्या तुम ईमानदार हो, क्या कोई धोखा नहीं जा रहा, और क्या इच्छा तुम्हें चला रही है।'
    },
    {
      id: 'friendship',
      kw: ['friend', 'friendship', 'best friend', 'betrayed', 'betrayal',
           'backstab', 'dosti', 'friend group'],
      title: 'On friendship',
      titleHi: 'मित्रता पर',
      verses: [
        { ref: 'Gita 6.9',
          sa: 'साधुष्वपि च पापेषु समबुद्धिर्विशिष्यते',
          en: 'One who is the same toward friend and foe, honour and dishonour, is the one whose mind is steady.',
          hi: 'जो मित्र और शत्रु, मान और अपमान में सम रहता है, उसका मन स्थिर है।' },
        { ref: 'Rigveda 10.71',
          sa: 'सखायो विश्वेदेवाः',
          en: 'The oldest hymn on speech: friends sit together and understand each other’s words. Friendship is built on being heard.',
          hi: 'वाणी पर सबसे पुराना सूक्त: मित्र साथ बैठते हैं और एक-दूसरे की बात समझते हैं। मित्रता सुने जाने पर बनती है।' }
      ],
      say: 'Aristotle said there are three friendships — those of use, of pleasure, and of character — and only the last survives a change in circumstance. If someone left when you stopped being useful or entertaining, the text would say you did not lose a friend of the third kind.',
      sayHi: 'अरस्तू ने तीन मित्रताएं गिनाईं — स्वार्थ की, आनंद की, और चरित्र की। केवल तीसरी हालात बदलने पर बचती है।'
    },
    {
      id: 'confusion',
      kw: ['confused', 'confusion', 'dont know what', "don't know what",
           'stuck', 'what should i', 'decision', 'choose', 'confused about'],
      title: 'When you cannot decide',
      titleHi: 'जब निर्णय न हो पाए',
      verses: [
        { ref: 'Gita 2.7',
          sa: 'कार्पण्यदोषोपहतस्वभावः',
          en: 'My nature is paralysed by the fault of faint-heartedness. Arjuna says this to Krishna — the Gita begins with someone admitting they cannot decide.',
          hi: 'मेरा स्वभाव कायरता से जकड़ गया है। अर्जुन यह कृष्ण से कहता है — गीता की शुरुआत ही इस बात से होती है।' },
        { ref: 'Gita 18.63',
          sa: 'यथेच्छसि तथा कुरु',
          en: 'Reflect on this fully, then do as you choose. Even the scripture does not decide for you.',
          hi: 'इस पर पूरा विचार करो, फिर जैसा चाहो वैसा करो। शास्त्र भी तुम्हारे बदले निर्णय नहीं लेता।' }
      ],
      say: 'Notice what the Gita does at the end: after seven hundred verses of teaching, it hands the decision back. "Reflect fully, then do as you choose." Clarity rarely arrives before you move — usually it arrives during.',
      sayHi: 'ध्यान दो गीता अंत में क्या करती है: सात सौ श्लोकों के बाद निर्णय तुम्हें लौटा देती है। स्पष्टता अक्सर चलने से पहले नहीं आती।'
    },
    {
      id: 'jealousy',
      kw: ['jealous', 'jealousy', 'envy', 'envious', 'why them', 'comparison',
           'comparing', 'everyone else', 'jalta'],
      title: 'On comparison',
      titleHi: 'तुलना पर',
      verses: [
        { ref: 'Gita 3.35',
          sa: 'श्रेयान्स्वधर्मो विगुणः परधर्मात्स्वनुष्ठितात्',
          en: 'Better to do your own work badly than another’s well. Comparison is the wrong unit of measurement.',
          hi: 'अपना कर्म अधूरा करना भी बेहतर है दूसरे का कर्म अच्छी तरह करने से।' },
        { ref: 'Isha Upanishad 2',
          sa: 'कुर्वन्नेवेह कर्माणि जिजीविषेच्छतं समाः',
          en: 'Do your work, and wish to live a hundred years. The span is given to you; what you do in it is yours.',
          hi: 'अपना कर्म करो, और सौ वर्ष जीने की इच्छा रखो।' }
      ],
      say: 'Comparison is measuring your life against someone else’s highlight reel, using a yardstick the text says is not yours. The instruction is not to stop noticing — it is to stop using their measure to judge your own.',
      sayHi: 'तुलना अपने जीवन को किसी और के पलों से नापना है। शास्त्र कहता है — देखना बंद नहीं करो, पर उनके पैमाने से अपने को मत नापो।'
    },
    {
      id: 'change',
      kw: ['change', 'changing', 'moved', 'moving', 'new city', 'left job',
           'lost job', 'start over', 'starting over', 'nothing is same'],
      title: 'When everything shifts',
      titleHi: 'जब सब बदल जाता है',
      verses: [
        { ref: 'Gita 2.20',
          sa: 'न जायते म्रियते वा कदाचिन्नायं भूत्वा भविता वा न भूयः',
          en: 'What is real is never born and never dies. It has not become, and it will not cease to be.',
          hi: 'आत्मा न जन्मता है न मरता है। न वह कभी बनी, न वह कभी मिटेगी।' },
        { ref: 'Gita 2.22',
          sa: 'वासांसि जीर्णानि यथा विहाय',
          en: 'As a person sheds worn clothes and puts on new ones, the dweller within sheds worn bodies.',
          hi: 'जैसे मनुष्य पुराने वस्त्र त्यागकर नए पहनता है, वैसे ही आत्मा पुराने शरीर त्यागकर नया लेती है।' }
      ],
      say: 'The image is of changing clothes, not of losing a self. Everything you are grieving the loss of was a garment in this reading — worn, then set down. That does not make the loss small; it makes it survivable.',
      sayHi: 'तस्वीर वस्त्र बदलने का है, अपने आप को खोने का नहीं। जिसका दुख है वह वस्त्र था — पहना गया, फिर रख दिया गया। इससे नुकसान छोटा नहीं होता — सहनीय होता है।'
    }
  ];

  var LANG = 'en';

  function detectTheme(text) {
    var t = ' ' + text.toLowerCase() + ' ';
    for (var i = 0; i < CRISIS.length; i++) {
      if (t.indexOf(CRISIS[i]) >= 0) return { id: 'crisis', guard: true };
    }
    var best = null, bestScore = 0;
    THEMES.forEach(function (th) {
      if (!th.kw) return;
      var s = 0;
      th.kw.forEach(function (k) { if (t.indexOf(k) >= 0) s += k.length; });
      if (s > bestScore) { bestScore = s; best = th; }
    });
    return best;
  }

  function crisisCard() {
    return '<div class="warn" style="border-color:#f0b8b8;background:#fdf2f2">' +
      '<strong style="font-size:14px">Please talk to someone now</strong>' +
      '<p style="font-size:13.5px;margin-top:6px">What you have written sounds heavy, and this ' +
      'page cannot hold it. These lines are free and answered by trained people:</p>' +
      HELPLINES.map(function (h) {
        return '<div style="padding:7px 0;border-bottom:1px solid #f3dede">' +
          '<strong style="font-size:14px">' + esc(h.n) + '</strong> · ' +
          '<a href="tel:' + esc(h.p.replace(/[^0-9+]/g, '')) + '" style="font-size:15px;font-weight:700">' +
          esc(h.p) + '</a><div class="muted" style="font-size:12px">' + esc(h.d) + '</div></div>';
      }).join('') +
      '<p style="font-size:13px;margin-top:8px">If you are in immediate danger, call 112. ' +
      'You do not have to explain yourself well — saying "I need help" is enough.</p></div>';
  }

  function answer(theme) {
    if (!theme || theme.guard) return crisisCard();
    var isHi = LANG === 'hi';
    var vs = theme.verses.map(function (v) {
      return '<div style="padding:10px 0;border-bottom:1px solid #eee">' +
        '<div class="muted" style="font-size:11.5px;text-transform:uppercase;letter-spacing:.04em">' +
        esc(v.ref) + '</div>' +
        '<div style="font-size:15px;margin-top:3px;font-family:Noto Sans Devanagari,Mangal,serif">' +
        esc(v.sa) + '</div>' +
        '<div style="font-size:13.5px;margin-top:5px">' + esc(isHi ? v.hi : v.en) + '</div></div>';
    }).join('');

    return '<div class="card" style="margin-top:10px">' +
      '<h3 style="margin-top:0">' + esc(isHi ? theme.titleHi : theme.title) + '</h3>' +
      vs +
      '<p style="font-size:13.5px;margin-top:10px">' + esc(isHi ? theme.sayHi : theme.say) + '</p>' +
      '<div class="warn">Sukhi matches what you wrote to a fixed set of themes and returns the verses ' +
      'the tradition holds for them. It is not an AI, it does not learn, and it is not a therapist. ' +
      'If this is more than a passing weight, a person you can talk to will do more than any verse.</div>' +
      '</div>';
  }

  function render(target) {
    var host = target || el('sukhihost');
    if (!host) return;

    host.innerHTML =
      '<div class="card"><h3>Sukhi · what’s on your mind?</h3>' +
      '<p class="muted">Write what is troubling you — a breakup, a friendship, a fear, a decision ' +
      'you cannot make. It will answer with what the Gita and the Upanishads say about that, in plain ' +
      'words, with the reference so you can check it.</p>' +
      '<div style="display:flex;gap:6px;margin-bottom:8px">' +
      '<button class="chip" id="skEn" style="font-size:12px">English</button>' +
      '<button class="chip" id="skHi" style="font-size:12px">हिंदी</button>' +
      '</div>' +
      '<textarea id="skIn" rows="4" placeholder="You can write in English or Hindi…"></textarea>' +
      '<div style="margin-top:10px"><button class="chip" id="skGo">Ask</button></div>' +
      '<div id="skOut"></div>' +
      '<div class="warn" style="margin-top:12px">This is a reflection tool built on classical texts, ' +
      'not a person and not a doctor. It cannot hear you, remember you, or notice if you are in ' +
      'danger. If you are, the numbers it gives you are answered by humans.</div></div>';

    function setLang(l) {
      LANG = l;
      el('skEn').style.fontWeight = l === 'en' ? '700' : '400';
      el('skHi').style.fontWeight = l === 'hi' ? '700' : '400';
    }
    setLang('en');

    el('skEn').onclick = function () { setLang('en'); };
    el('skHi').onclick = function () { setLang('hi'); };
    el('skGo').onclick = function () {
      var v = (el('skIn').value || '').trim();
      if (!v) { el('skIn').focus(); return; }
      el('skOut').innerHTML = answer(detectTheme(v));
      el('skOut').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };
  }

  function attach() {
    var sec = el('shastra') || el('jyotish');
    if (!sec) return;
    var host = el('sukhihost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'sukhihost';
      sec.insertBefore(host, sec.firstChild);
    }
    if (!host.innerHTML.trim()) render();
  }

  function boot() {
    var tries = 0;
    var iv = setInterval(function () {
      if (el('shastra') || el('jyotish')) { attach(); clearInterval(iv); }
      else if (++tries > 40) clearInterval(iv);
    }, 250);
    window.addEventListener('hashchange', function () { setTimeout(attach, 200); });
  }

  /* The floating button mounts this into its own panel. */
  window.DBSukhi = { mount: render };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
