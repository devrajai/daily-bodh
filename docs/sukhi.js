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

  /* -------------------------------------------------------------- greeting */
  /* Always Indian Standard Time, whatever the phone is set to. A visitor in Dubai or
     London should still be greeted by the Indian clock, because this is an Indian site
     and the panchang it sits beside is IST. */
  function istNow() {
    var d = new Date();
    return new Date(d.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  }
  function greetingKey() {
    var h = istNow().getHours();
    if (h >= 4 && h < 12) return 'morning';
    if (h >= 12 && h < 17) return 'afternoon';
    if (h >= 17 && h < 21) return 'evening';
    return 'night';
  }

  var GREET = {
    morning:   { en: 'Good morning', hi: '\u0938\u0941\u092a\u094d\u0930\u092d\u093e\u0924',
                 ta: '\u0b95\u0bbe\u0bb2\u0bc8 \u0bb5\u0923\u0915\u094d\u0915\u092e\u094d',
                 bn: '\u09b6\u09c1\u09ad \u09b8\u0995\u09be\u09b2',
                 mr: '\u0936\u0941\u092d \u092a\u094d\u0930\u0939\u093e\u0930',
                 te: '\u0c36\u0c41\u0c2d\u0c4b\u0c26\u0c2f\u0c02',
                 gu: '\u0ab8\u0ac1\u0aaa\u0acd\u0ab0\u0aad\u0abe\u0aa4',
                 sa: '\u0938\u0941\u092a\u094d\u0930\u092d\u093e\u0924\u092e\u094d' },
    afternoon: { en: 'Good afternoon', hi: '\u0928\u092e\u0938\u094d\u0915\u093e\u0930',
                 ta: '\u0bae\u0ba4\u0bbf\u0baf \u0bb5\u0923\u0915\u094d\u0915\u092e\u094d',
                 bn: '\u09b6\u09c1\u09ad \u0985\u09aa\u09b0\u09be\u09b9\u09cd\u09a8',
                 mr: '\u0936\u0941\u092d \u0926\u0941\u092a\u093e\u0930',
                 te: '\u0c36\u0c41\u0c2d \u0c2e\u0c27\u0c4d\u0c2f\u0c3e\u0c39\u0c4d\u0c28\u0c02',
                 gu: '\u0ab6\u0ac1\u0aad \u0aac\u0aaa\u0acb\u0ab0',
                 sa: '\u0928\u092e\u0938\u094d\u0924\u0947' },
    evening:   { en: 'Good evening', hi: '\u0936\u0941\u092d \u0938\u093e\u092f\u0902',
                 ta: '\u0bae\u0bbe\u0bb2\u0bc8 \u0bb5\u0923\u0915\u094d\u0915\u092e\u094d',
                 bn: '\u09b6\u09c1\u09ad \u09b8\u09a8\u09cd\u09a7\u09cd\u09af\u09be',
                 mr: '\u0936\u0941\u092d \u0938\u093e\u092f\u0902\u0915\u093e\u0933',
                 te: '\u0c36\u0c41\u0c2d \u0c38\u0c3e\u0c2f\u0c02\u0c24\u0c4d\u0c30\u0c02',
                 gu: '\u0ab6\u0ac1\u0aad \u0ab8\u0abe\u0aaf\u0a82\u0a95\u0abe\u0ab3',
                 sa: '\u0936\u0941\u092d \u0938\u093e\u092f\u0902' },
    night:     { en: 'Good night', hi: '\u0936\u0941\u092d \u0930\u093e\u0924\u094d\u0930\u093f',
                 ta: '\u0b87\u0ba9\u0bbf\u0baf \u0b87\u0bb0\u0bb5\u0bc1',
                 bn: '\u09b6\u09c1\u09ad \u09b0\u09be\u09a4',
                 mr: '\u0936\u0941\u092d \u0930\u093e\u0924\u094d\u0930\u0940',
                 te: '\u0c36\u0c41\u0c2d \u0c30\u0c3e\u0c24\u0c4d\u0c30\u0c3f',
                 gu: '\u0ab6\u0ac1\u0aad \u0ab0\u0abe\u0aa4',
                 sa: '\u0936\u0941\u092d\u0930\u093e\u0924\u094d\u0930\u093f\u0903' }
  };

  /* A message that is only a greeting - no problem stated yet. */
  var BARE = /^(hi+|hello+|hey+|hii+|namaste|namaskar|namaskaram|vanakkam|salaam|good (morning|afternoon|evening|night)|gm|hlo|hlw)[\s!.?]*$/i;

  function isBareGreeting(text) {
    return BARE.test(String(text).trim());
  }

  function greetingLine() {
    var k = greetingKey();
    var g = GREET[k];
    return (LANG !== 'en' && g[LANG]) ? g[LANG] : g.en;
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
    },
    {
      id: 'family',
      kw: ['parents', 'family', 'mother', 'father', 'mummy', 'papa', 'ghar wale',
           'pressure from home', 'marriage pressure', 'shaadi', 'expectations',
           'they want me to', 'family wants'],
      title: 'When your family wants a different life',
      titleHi: 'जब परिवार कुछ और चाहता है',
      verses: [
        { ref: 'Gita 3.35',
          sa: 'श्रेयान्स्वधर्मो विगुणः परधर्मात्स्वनुष्ठितात्',
          en: 'Better your own path, badly done, than someone else\u2019s done well. A life lived to meet another\u2019s expectation is still not your life.',
          hi: 'अपना धर्म अधूरा करना भी बेहतर है दूसरे का धर्म अच्छी तरह करने से। किसी और की अपेक्षा पूरी करने में बिताया जीवन तुम्हारा जीवन नहीं है।' },
        { ref: 'Taittiriya Upanishad 1.11',
          sa: 'मातृदेवो भव । पितृदेवो भव ।',
          en: 'Treat your mother and father as divine. The same text does not say obey them in everything \u2014 respect and agreement are different things.',
          hi: 'माता और पिता को देवता मानो। वही ग्रंथ यह नहीं कहता कि हर बात में उनकी आज्ञा मानो \u2014 सम्मान और सहमति अलग चीज़ें हैं।' }
      ],
      say: 'Both verses are needed together. One gives you the right to your own path; the other tells you not to win that right by contempt. You can refuse a decision and still honour the people who made it. What corrodes families is not disagreement \u2014 it is the silent verdict that they were fools for caring.',
      sayHi: 'दोनों श्लोक साथ चाहिए। एक तुम्हें अपने रास्ते का अधिकार देता है, दूसरा कहता है कि यह अधिकार उन्हें नीचा दिखाकर मत जीतो। तुम निर्णय मना कर सकते हो और फिर भी उनका सम्मान रख सकते हो।'
    },
    {
      id: 'failure',
      kw: ['exam', 'exams', 'failed exam', 'failed my exam', 'failed the exam',
           'exam result', 'did not clear', 'failed again', 'marks', 'result', 'results', 'backlog',
           'jobless', 'no job', 'rejected', 'interview', 'placement', 'career fail',
           'did not get', 'competition exam', 'upsc', 'neet', 'jee'],
      title: 'When the result was not what you worked for',
      titleHi: 'जब नतीजा वैसा नहीं आया जैसा चाहा था',
      verses: [
        { ref: 'Gita 2.48',
          sa: 'सिद्ध्यसिद्ध्योः समो भूत्वा समत्वं योग उच्यते',
          en: 'Be even in success and failure. This evenness itself is called yoga.',
          hi: 'सिद्धि और असिद्धि में सम रहो। यही समता योग कहलाती है।' },
        { ref: 'Gita 18.14',
          sa: 'अधिष्ठानं तथा कर्ता करणं च पृथग्विधम्',
          en: 'Every action has five causes \u2014 the body, the doer, the instruments, the effort, and what is beyond anyone. Effort is one of five, not the only one.',
          hi: 'हर कर्म के पाँच कारण हैं \u2014 शरीर, कर्ता, साधन, प्रयास, और जो किसी के वश में नहीं। प्रयास पाँच में से एक है, अकेला नहीं।' }
      ],
      say: 'The second verse is the one that helps after a bad result. You did the effort \u2014 that was one of five causes, and the other four were never yours to control. That is not a consolation prize; it is an accurate account of what happened. What you can still change is what you do next, and that is a fifth of the picture that remains entirely in your hands.',
      sayHi: 'दूसरा श्लोक बुरे नतीजे के बाद काम आता है। प्रयास तुमने किया \u2014 वह पाँच कारणों में से एक था, बाकी चार तुम्हारे वश में कभी थे ही नहीं। यह दिलासा नहीं, सही हिसाब है।'
    },
    {
      id: 'social',
      kw: ['instagram', 'insta', 'social media', 'scrolling', 'feed', 'reels',
           'everyone is doing better', 'their life', 'posts', 'followers'],
      title: 'When everyone online seems to be ahead',
      titleHi: 'जब ऑनलाइन सब आगे निकलते लगें',
      verses: [
        { ref: 'Gita 2.69',
          sa: 'या निशा सर्वभूतानां तस्यां जागर्ति संयमी',
          en: 'What is night for everyone else, the disciplined person stays awake to \u2014 and what everyone chases, they let pass.',
          hi: 'जो सबके लिए रात है, उसमें संयमी जागता है \u2014 और जिसके पीछे सब दौड़ते हैं, वह उसे जाने देता है।' },
        { ref: 'Isha Upanishad 1',
          sa: 'ईशावास्यमिदं सर्वं यत्किञ्च जगत्यां जगत्',
          en: 'All this \u2014 whatever moves in this world \u2014 is already inhabited. Nothing you are scrolling past is more real than where you are sitting.',
          hi: 'यह सब \u2014 जो कुछ इस जगत में चलता है \u2014 पहले से भरा हुआ है। जो तुम स्क्रॉल कर रहे हो, वह तुम्हारी जगह से ज़्यादा सच्चा नहीं है।' }
      ],
      say: 'A feed is a highlight reel with the boring parts deleted and the failures never posted. You are comparing your whole day to their edited minute. The verse does not ask you to stop looking \u2014 it asks you to notice what you are awake to, and whether the thing you are chasing is even yours to want.',
      sayHi: 'फ़ीड एक हाइलाइट रील है जिसमें ऊबाऊ हिस्से काट दिए गए और असफलताएँ कभी पोस्ट नहीं हुईं। तुम अपना पूरा दिन उनके काटे हुए एक मिनट से नाप रहे हो।'
    },
    {
      id: 'guilt',
      kw: ['guilt', 'guilty', 'ashamed', 'shame', 'regret', 'i did something wrong',
           'my fault', 'i hurt', 'i ruined', 'cannot forgive myself', 'galti'],
      title: 'When you cannot forgive yourself',
      titleHi: 'जब अपने आप को माफ़ नहीं कर पाते',
      verses: [
        { ref: 'Gita 4.36',
          sa: 'अपि चेदसि पापेभ्यः सर्वेभ्यः पापकृत्तमः',
          en: 'Even if you were the worst of all wrongdoers, the raft of knowledge carries you across.',
          hi: 'अगर तुम सबसे बड़े पापी भी हो, ज्ञान की नाव तुम्हें पार लगा देती है।' },
        { ref: 'Gita 18.66',
          sa: 'सर्वधर्मान्परित्यज्य मामेकं शरणं व्रज',
          en: 'Let go of every rule you are using to condemn yourself, and take refuge. I will free you from all of it.',
          hi: 'उन सब नियमों को छोड़ दो जिनसे तुम अपने आप को दोष दे रहे हो, और शरण में आओ। मैं तुम्हें सबसे मुक्त कर दूँगा।' }
      ],
      say: 'Guilt has a use: it is the signal that you did something you would not choose again. It stops being useful the moment it turns into a sentence you serve forever. The Gita is unusually blunt here \u2014 even the worst record is not final. Repair where you can, then stop treating the past as a verdict on the present.',
      sayHi: 'ग्लानि का एक काम है: यह बताती है कि तुमने कुछ किया जो दोबारा नहीं चुनोगे। वह उस पल बेकार हो जाती है जब वह उम्र भर की सज़ा बन जाए।'
    },
    {
      id: 'grief',
      kw: ['died', 'death', 'passed away', 'funeral', 'lost my', 'no more',
           'my father died', 'my mother died', 'he died', 'she died', 'died last',
           'passed last', 'no longer with us',
           'gone forever', 'cremation', 'expired', 'he is no more', 'she is no more'],
      title: 'When someone has died',
      titleHi: 'जब कोई चल बसा हो',
      verses: [
        { ref: 'Gita 2.27',
          sa: 'जातस्य हि ध्रुवो मृत्युर्ध्रुवं जन्म मृतस्य च',
          en: 'Death is certain for what is born, and birth is certain for what has died. This is not a comfort \u2014 it is what has always been true.',
          hi: 'जन्म लेने वाले की मृत्यु निश्चित है, और मरने वाले का जन्म निश्चित है। यह दिलासा नहीं \u2014 यह सदा से सच है।' },
        { ref: 'Gita 2.13',
          sa: 'देहिनोऽस्मिन्यथा देहे कौमारं यौवनं जरा',
          en: 'As the one within passes through childhood, youth and old age in this body, so it passes into another. What you loved was not the body alone.',
          hi: 'जैसे इस देह में जीवात्मा बचपन, जवानी और बुढ़ापे से गुज़रती है, वैसे ही वह दूसरी देह में जाती है। जिससे तुमने प्रेम किया वह सिर्फ़ देह नहीं थी।' }
      ],
      say: 'The Gita does not tell you not to grieve \u2014 Arjuna grieves for eighteen chapters and is never scolded for it. What it refuses is the idea that the person was only the body you could touch. Grief is the price of having loved something real, and no verse is meant to make that price smaller.',
      sayHi: 'गीता यह नहीं कहती कि शोक मत करो \u2014 अर्जुन अठारह अध्याय तक शोक करता है और उसे कभी डाँटा नहीं जाता। वह सिर्फ़ इस बात से इनकार करती है कि व्यक्ति केवल वही देह था जिसे छुआ जा सकता था।'
    },
    {
      id: 'stayleave',
      kw: ['should i stay', 'should i leave', 'stay or leave', 'whether to break',
           'leave him', 'leave her', 'walk away', 'give it another chance',
           'one more chance', 'should i end', 'is it worth staying'],
      title: 'Should I stay or leave',
      titleHi: 'रुकूँ या जाऊँ',
      verses: [
        { ref: 'Gita 2.38',
          sa: 'सुखदुःखे समे कृत्वा लाभालाभौ जयाजयौ',
          en: 'Treat pleasure and pain, gain and loss, victory and defeat the same \u2014 then act.',
          hi: 'सुख-दुख, लाभ-हानि, जय-पराजय को समान मानकर फिर कर्म करो।' },
        { ref: 'Gita 18.63',
          sa: 'यथेच्छसि तथा कुरु',
          en: 'Reflect on this fully, then do as you choose.',
          hi: 'इस पर पूरा विचार करो, फिर जैसा चाहो वैसा करो।' }
      ],
      say: 'The instruction is to decide from evenness, not from fear of either outcome. Ask which choice you would make if you were not afraid of being alone \u2014 and which you would make if you were not afraid of the argument. If the two answers differ, the decision is being made by fear, not by you. No verse will make it for you; the Gita hands it back deliberately.',
      sayHi: 'निर्णय समता से करो, किसी भी नतीजे के डर से नहीं। पूछो \u2014 अगर अकेले रहने का डर न होता तो क्या चुनते, और अगर झगड़े का डर न होता तो क्या चुनते। अगर दोनों जवाब अलग हैं, तो फ़ैसला डर ले रहा है, तुम नहीं।'
    }
  ];

  var LANG = 'en';

  /* Conversational answers, matched by keyword before theme detection. These are more
     specific than a theme: "who are you" or "ketu mahadasha" want that answer, not a verse.
     Loaded as static data, so it works offline and costs nothing. */
  var QA = [];
  var STORIES = {};
  function loadQA() {
    fetch('data/sukhi-qa.json').then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (d) {
      if (d && Array.isArray(d.pairs)) QA = d.pairs;
    }).catch(function () {});
    fetch('data/sukhi-stories.json').then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (d) {
      if (d && d.stories) STORIES = d.stories;
    }).catch(function () {});
  }

  /* A pair is used only when its match is decisive: at least one keyword appears and the
     longest matching keyword is 6+ characters. Otherwise a vague query like "money" would
     hijack a real problem. */
  function matchQA(text) {
    var t = ' ' + String(text).toLowerCase() + ' ';
    var best = null, bestLen = 0;
    QA.forEach(function (p) {
      p.kw.forEach(function (k) {
        if (k.length >= 6 && t.indexOf(k) >= 0 && k.length > bestLen) {
          best = p; bestLen = k.length;
        }
      });
    });
    return best;
  }


  /* Themes generated offline by tools/gen_themes.py and committed as static data.
     Merged in if present; if the file is missing or malformed the hand-written set
     above still works exactly as before. No network call, no API key, no cost. */
  (function () {
    try {
      fetch('data/sukhi-extra.json').then(function (r) {
        return r.ok ? r.json() : null;
      }).then(function (d) {
        if (!d || !Array.isArray(d.themes)) return;
        var have = {};
        THEMES.forEach(function (t) { have[t.id] = 1; });
        d.themes.forEach(function (t) {
          if (!t || !t.id || have[t.id]) return;
          if (!t.kw || !t.verses || t.verses.length !== 2) return;
          THEMES.push(t); have[t.id] = 1;
        });
      }).catch(function () {});
    } catch (e) {}
  })();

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
    var pick = function (v, base) {
      // v[LANG] when the generator supplied it; otherwise English.
      var k = (base === 'title') ? ('title' + (LANG === 'hi' ? 'Hi' : '')) : null;
      return null;
    };
    var tr = function (obj, key) {
      var k = key + (LANG === 'hi' ? 'Hi' : '');
      if (LANG !== 'en' && obj[k]) return obj[k];
      if (LANG !== 'en' && obj[LANG]) return obj[LANG];
      return obj[key];
    };
    var vs = theme.verses.map(function (v) {
      return '<div style="padding:10px 0;border-bottom:1px solid #eee">' +
        '<div class="muted" style="font-size:11.5px;text-transform:uppercase;letter-spacing:.04em">' +
        esc(v.ref) + '</div>' +
        '<div style="font-size:15px;margin-top:3px;font-family:Noto Sans Devanagari,Mangal,serif">' +
        esc(v.sa) + '</div>' +
        '<div style="font-size:13.5px;margin-top:5px">' +
        esc(LANG === 'en' ? v.en : (v[LANG] || v.en)) + '</div></div>';
    }).join('');

    return '<div class="card" style="margin-top:10px">' +
      '<h3 style="margin-top:0">' + esc(tr(theme, 'title')) + '</h3>' +
      vs +
      '<p style="font-size:13.5px;margin-top:10px">' + esc(tr(theme, 'say')) + '</p>' +
      '<div class="warn">Sukhi matches what you wrote to a fixed set of themes and returns the verses ' +
      'the tradition holds for them. It is not an AI, it does not learn, and it is not a therapist. ' +
      'If this is more than a passing weight, a person you can talk to will do more than any verse.</div>' +
      '</div>';
  }

  function render(target) {
    var host = target || el('sukhihost');
    if (!host) return;

    host.innerHTML =
      '<div class="card" style="flex:1;display:flex;flex-direction:column;min-height:0">' +
      '<h3 style="flex:0 0 auto">Sukhi · what’s on your mind?</h3>' +
      '<p class="muted">Write what is troubling you — a breakup, a friendship, a fear, a decision ' +
      'you cannot make. It will answer with what the Gita and the Upanishads say about that, in plain ' +
      'words, with the reference so you can check it.</p>' +
      '<div style="display:flex;gap:6px;margin-bottom:8px">' +
      ['en|English', 'hi|हिंदी', 'ta|தமிழ்', 'bn|বাংলা',
       'mr|मराठी', 'te|తెలుగు']
        .map(function (x) {
          var p = x.split('|');
          return '<button class="chip sklang" data-l="' + p[0] + '" style="font-size:12px">' + p[1] + '</button>';
        }).join('') +
      '</div>' +
      '<textarea id="skIn" rows="4" placeholder="You can write in English or Hindi…" ' +
      'style="flex:1;min-height:90px"></textarea>' +
      '<div style="margin-top:10px"><button class="chip" id="skGo">Ask</button></div>' +
      '<div id="skOut" style="flex:1;min-height:0;overflow-y:auto"></div>' +
      '<div class="warn" style="margin-top:12px">This is a reflection tool built on classical texts, ' +
      'not a person and not a doctor. It cannot hear you, remember you, or notice if you are in ' +
      'danger. If you are, the numbers it gives you are answered by humans.</div></div>';

    function setLang(l) {
      LANG = l;
      Array.prototype.forEach.call(host.querySelectorAll('.sklang'), function (b) {
        b.style.fontWeight = b.getAttribute('data-l') === l ? '700' : '400';
      });
    }
    setLang('en');
    Array.prototype.forEach.call(host.querySelectorAll('.sklang'), function (b) {
      b.onclick = function () { setLang(b.getAttribute('data-l')); };
    });
    el('skGo').onclick = function () {
      var v = (el('skIn').value || '').trim();
      if (!v) { el('skIn').focus(); return; }
      var out = el('skOut');

      // Crisis is checked HERE, on the device, before anything is sent anywhere. If it
      // matches, the helplines show immediately and no message leaves the phone.
      // A greeting on its own is not a problem to read. Answer it in kind, using the
      // Indian clock, and invite the real question. Nothing is sent anywhere.
      if (isBareGreeting(v)) {
        out.innerHTML =
          '<div class="card"><div style="font-size:16px;font-weight:700;margin-bottom:6px">' +
          esc(greetingLine()) + '</div>' +
          '<p class="muted" style="font-size:13.5px">' +
          'What\u2019s on your mind today? Write whatever is troubling you \u2014 a relationship, ' +
          'a fear, a decision you cannot make \u2014 and I will answer from the Gita and the ' +
          'Upanishads.</p></div>';
        out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return;
      }

      // A specific question gets its specific answer before anything else.
      var qa = matchQA(v);
      if (qa) {
        // answers are stored per language; fall back to English
        var qaText = (qa.a && typeof qa.a === 'object')
          ? (qa.a[LANG] || qa.a.en || '')
          : String(qa.a || '');
        out.innerHTML =
          '<div class="card"><div style="font-size:13.5px;line-height:1.75;white-space:pre-wrap">' +
          esc(qaText) + '</div>' +
          '<div class="warn" style="margin-top:10px">Answered from this site\u2019s own notes. ' +
          'Not a prediction, and not a substitute for a person qualified to help.</div></div>';
        out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return;
      }

      var theme = detectTheme(v);
      if (theme && theme.guard) {
        out.innerHTML = crisisCard();
        out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        return;
      }

      // Try the model, fall back to the built-in themes. The fallback is not a degraded
      // mode - it is the same answer the site gave before, and it works with no network.
      out.innerHTML = '<div class="card"><p class="muted">Thinking\u2026</p></div>';
      fetch('/api/sukhi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: v, lang: LANG })
      }).then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json();
      }).then(function (d) {
        if (!d || !d.reply) throw new Error('no reply');
        out.innerHTML =
          '<div class="card"><div style="font-size:13.5px;white-space:pre-wrap;line-height:1.65">' +
          esc(d.reply) + '</div>' +
          '<div class="warn" style="margin-top:10px">Sukhi is a reflection tool built on classical ' +
          'texts. It is not a person, not a doctor and not a therapist, and it cannot notice if you ' +
          'are in danger. Verses are cited so you can check them.</div></div>';
        out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }).catch(function () {
        out.innerHTML = answer(theme);
        out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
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

  function wireSave() {
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-save]') : null;
      if (!b) return;
      var ok = saveVerse({ v: b.getAttribute('data-save'), s: b.getAttribute('data-src') || '',
                           t: b.getAttribute('data-txt') || '', at: Date.now() });
      b.textContent = ok ? '\u2605 Saved' : 'Already saved';
      b.disabled = true;
      b.style.opacity = '.7';
    });
  }

  function boot() {
    wireSave();
    loadQA();
    setTimeout(function () { loadScriptures(function () {}); loadLessons(function () {}); }, 1500);
    var tries = 0;
    var iv = setInterval(function () {
      if (el('shastra') || el('jyotish')) { attach(); clearInterval(iv); }
      else if (++tries > 40) clearInterval(iv);
    }, 250);
    window.addEventListener('hashchange', function () { setTimeout(attach, 200); });
  }

  /* The floating button mounts this into its own panel. */

  /* ---------------------------------------------------------- scripture search
     Asli kitaabon mein dhoondhta hai. Ye "seekhna" nahi hai - ye retrieval hai, aur
     ismein ek fayda hai: jawab text se aata hai, kisi ke banaye summary se nahi, aur
     reference saath aata hai taaki reader khud check kar sake.

     Index 861 KB ka hai, isliye sirf pehli baar load hota hai. */
  var SC = null, scLoading = false;
  var LESSONS = null, lsLoading = false;

  function loadLessons(cb) {
    if (LESSONS) { cb(); return; }
    if (lsLoading) return;
    lsLoading = true;
    fetch('data/lesson-index.json').then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { LESSONS = d; lsLoading = false; cb(); })
      .catch(function () { lsLoading = false; });
  }

  /* Kis lesson mein is vishay par baat hui hai. Sukhi teacher ke shabd nahi bolta -
     sirf lesson ka naam aur link deta hai, taaki reader khud sun sake. */
  function findLessons(text, limit) {
    if (!LESSONS || !LESSONS.keys) return [];
    var words = String(text).toLowerCase().match(/[a-z]{4,}/g) || [];
    var score = {};
    words.forEach(function (w) {
      // Title match counts for much more than a passing mention in the transcript.
      var tids = LESSONS.titles && LESSONS.titles[w];
      if (tids) {
        var tw = 4 / Math.log(2 + tids.length);
        tids.forEach(function (id) { score[id] = (score[id] || 0) + tw; });
      }
      var ids = LESSONS.keys[w];
      if (!ids) return;
      var weight = 1 / Math.log(2 + ids.length);
      ids.forEach(function (id) { score[id] = (score[id] || 0) + weight; });
    });
    return Object.keys(score)
      .map(function (id) { return { id: +id, s: score[id] }; })
      .sort(function (a, b) { return b.s - a.s; })
      .slice(0, limit || 2)
      .map(function (x) { return LESSONS.lessons[x.id]; });
  }

  function lessonBlock(hits) {
    if (!hits.length) return '';
    return '<div style="margin-top:10px;padding:10px 12px;background:#f6f3ff;border-radius:8px">' +
      '<div style="font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#6b46c1;' +
      'margin-bottom:6px">Covered in a lesson</div>' +
      hits.map(function (l) {
        return '<div style="font-size:12.5px;line-height:1.5;margin-bottom:4px">' +
          (l.u ? '<a href="' + esc(l.u) + '" target="_blank" rel="noopener" ' +
                 'style="color:#5b21b6">' + esc(l.t) + '</a>' : esc(l.t)) +
          ' <span style="color:#999">(' + esc(l.d) + ')</span></div>';
      }).join('') +
      '<div style="font-size:11px;color:#888;margin-top:6px">These are someone else’s ' +
      'lessons. I point you to them; I do not speak for them.</div></div>';
  }

  /* Session memory. Sirf is page ke andar, aur page band hone par gayab - localStorage
     mein nahi. Sukhi ko pichli 3 baatein yaad rehti hain taaki baat-cheet ban sake, par
     kuch bhi save nahi hota. */
  var TURNS = [];
  function remember(q, a) {
    TURNS.push({ q: String(q).slice(0, 200), a: String(a).slice(0, 160) });
    if (TURNS.length > 4) TURNS.shift();
  }

  /* ---------------------------------------------------------- feedback queue
     Jab Sukhi ko jawab nahi milta, wo sawaal localStorage mein likh leta hai. Isse pata
     chalta hai ki log kya pooch rahe hain jiska jawab humare paas nahi - aur wahi agla
     content hona chahiye.

     Ye "seekhna" nahi hai. Kuch bhi server par nahi jaata, koi model update nahi hota.
     Ye sirf ek list hai jo aap khud dekh sakte hain aur usse content likh sakte hain.

     Ise jaan-boojh kar local rakha hai: agar ye sawaal server par jaate, to wahi privacy
     khatam ho jaati jo is site ko baaki sabse alag karti hai. */
  var FB_KEY = 'dailybodh.unanswered';

  function logUnanswered(q, why) {
    try {
      var list = JSON.parse(localStorage.getItem(FB_KEY) || '[]');
      var k = String(q).toLowerCase().trim();
      var hit = null;
      for (var i = 0; i < list.length; i++) {
        if (list[i].q === k) { hit = list[i]; break; }
      }
      if (hit) { hit.n = (hit.n || 1) + 1; hit.at = Date.now(); }
      else list.unshift({ q: k, n: 1, why: why || 'no match', at: Date.now() });
      localStorage.setItem(FB_KEY, JSON.stringify(list.slice(0, 200)));
    } catch (e) {}
  }

  function unansweredList() {
    try { return JSON.parse(localStorage.getItem(FB_KEY) || '[]'); } catch (e) { return []; }
  }

  function exportUnanswered() {
    var list = unansweredList();
    if (!list.length) return null;
    var lines = ['question,times,reason,when'];
    list.forEach(function (r) {
      var q = '"' + String(r.q).replace(/"/g, '""') + '"';
      lines.push([q, r.n || 1, '"' + (r.why || '') + '"',
                  new Date(r.at || Date.now()).toISOString()].join(','));
    });
    return lines.join('\n');
  }

  var SAVED_KEY = 'dailybodh.saved';

  function savedList() {
    try { return JSON.parse(localStorage.getItem(SAVED_KEY) || '[]'); } catch (e) { return []; }
  }

  function saveVerse(item) {
    try {
      var list = savedList();
      if (list.some(function (x) { return x.v === item.v; })) return false;
      list.unshift(item);
      localStorage.setItem(SAVED_KEY, JSON.stringify(list.slice(0, 60)));
      return true;
    } catch (e) { return false; }
  }

  function saveButton(v, src, txt) {
    return '<button type="button" data-save="' + esc(v) + '" data-src="' + esc(src || '') +
      '" data-txt="' + esc(String(txt).slice(0, 300)) + '" ' +
      'style="margin-top:10px;border:1px solid #ddd;background:#fff;border-radius:16px;' +
      'padding:6px 12px;font-size:12.5px;cursor:pointer;font-family:inherit">' +
      '\u2606 Save this</button>';
  }

  function contextLine() {
    if (!TURNS.length) return '';
    return TURNS.map(function (t) { return 'User: ' + t.q; }).join('\n');
  }

  function loadScriptures(cb) {
    if (SC) { cb(); return; }
    if (scLoading) return;
    scLoading = true;
    fetch('data/scripture-index.json', { cache: 'default' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { SC = d; scLoading = false; cb(); })
      .catch(function () { scLoading = false; });
  }

  function searchScriptures(text, limit) {
    if (!SC || !SC.passages) return [];
    var words = String(text).toLowerCase().match(/[a-z]{4,}/g) || [];
    var score = {};
    words.forEach(function (w) {
      var ids = SC.keys[w];
      if (!ids) return;
      // rare words count for more: a key pointing at few passages is more specific
      var weight = 1 / Math.log(2 + ids.length);
      ids.forEach(function (id) { score[id] = (score[id] || 0) + weight; });
    });
    return Object.keys(score)
      .map(function (id) { return { id: +id, s: score[id] }; })
      .sort(function (a, b) { return b.s - a.s; })
      .slice(0, limit || 2)
      .map(function (x) { return SC.passages[x.id]; });
  }

  /* Headless answer. The new shell owns the composer, so this only needs to turn a
     message into the block that goes above it. Crisis first, then Q&A, then theme. */
  function answerFor(v) {
    var qa = matchQA(v);
    if (qa) {
      var t = (qa.a && typeof qa.a === 'object') ? (qa.a[LANG] || qa.a.en || '') : String(qa.a || '');
      return '<div style="font-size:14px;line-height:1.75;white-space:pre-wrap">' + esc(t) + '</div>' +
        '<div style="margin-top:10px;font-size:11.5px;color:#7a7a7a;padding:8px 10px;' +
        'background:#faf8fd;border-radius:8px">' +
        (function () {
          // Source label. Honest about how far the check went: a Gita verse is verified
          // against the real chapter lengths; another text is only confirmed to exist.
          var v = qa.verified, src = qa.src || '';
          if (v === 'verse') return 'Source: ' + esc(src) + ' \u2014 verse checked against the text.';
          if (v === 'name') return 'Source: ' + esc(src) + ' \u2014 classical text, verse not independently checked.';
          if (v === 'unverified') return 'No verified source for this entry.';
          return 'Answered from this site\u2019s own notes.';
        })() +
        ' Not a prediction, and not a substitute for a person qualified to help.</div>';
    }
    // Kitaabon mein dekho PEHLE. Asli passage milta hai to wahi jawab ka aadhaar banta
    // hai - theme se pehle, kyunki text se aaya jawab check kiya ja sakta hai.
    var hits = searchScriptures(v, 2);
    if (hits.length) {
      var h = hits[0];
      var body = h.t.length > 520 ? h.t.slice(0, 520).replace(/\s+\S*$/, '') + '\u2026' : h.t;
      return '<div style="font-size:13.5px;line-height:1.75;white-space:pre-wrap">' +
        esc(body) + '</div>' +
        '<div style="margin-top:10px;font-size:11.5px;color:#7a7a7a;padding:8px 10px;' +
        'background:#faf8fd;border-radius:8px">From ' + esc(h.s) +
        ' \u2014 public-domain translation.' +
        saveButton(body, h.s, body) + '</div>';
    }
    // Kuch bhi theek se match nahi hua. Theme pakadne ki koshish se pehle dekho ki
    // sawaal site ke vishay mein hai bhi ya nahi. Galat theme thopna sabse bura hai.
    var th = detectTheme(v);
    if (!th || th.id === 'general') logUnanswered(v, 'no theme');
    var words = String(v).toLowerCase().match(/[a-z]{4,}/g) || [];
    var inScope = /(kundli|kundali|rashi|nakshatra|dasha|grah|planet|house|bhava|yog|dosha|mangal|shani|sade|lagna|ascendant|numerolog|mulank|bhagyank|vastu|palm|hast|gita|upanishad|mantra|puja|festival|panchang|tithi|muhurat|remedy|gemstone|jyotish|astrolog)/i.test(v);
    if (!inScope && words.length > 2) {
      logUnanswered(v, 'out of scope');
      return '<div style="font-size:13.5px;line-height:1.75">Is sawaal ka jawab mere paas nahi hai. ' +
        'Main Jyotish, numerology, Vastu, palmistry aur Gita-Upanishad ke baare mein hi ' +
        'jaanti hoon - aur wahan bhi sirf wahi jo is site mein likha hai.</div>' +
        '<div style="margin-top:10px;font-size:12px;color:#7a7a7a;padding:8px 10px;' +
        'background:#faf8fd;border-radius:8px">Kisi aise insaan se poochho jo is vishay ko ' +
        'jaanta ho. Main galat jawab dene se behtar hoon ki saaf keh doon.</div>';
    }
    var a = answer(th);
    remember(v, th ? th.id : '');
    var lh = findLessons(v, 2);
    if (lh.length) a += lessonBlock(lh);
    return a;
  }

  /* Append one exchange into a scrolling container. */
  function ask(text, host) {
    if (!host) return;
    var mine = document.createElement('div');
    mine.style.cssText = 'align-self:flex-end;max-width:85%;margin:0 0 12px auto;' +
      'background:#5b21b6;color:#fff;padding:10px 14px;border-radius:16px 16px 4px 16px;' +
      'font-size:14px;line-height:1.5;white-space:pre-wrap';
    mine.textContent = text;
    host.appendChild(mine);

    var reply = document.createElement('div');
    reply.style.cssText = 'margin:0 0 16px;padding:14px;background:#fff;border:1px solid #eee;' +
      'border-radius:16px 16px 16px 4px;font-size:14px;line-height:1.75';
    reply.innerHTML = answerFor(text);
    host.appendChild(reply);
    host.scrollTop = host.scrollHeight;
  }

  window.DBSukhi = { mount: render, ask: ask, answerFor: answerFor,
                     unanswered: unansweredList, exportUnanswered: exportUnanswered,
                     lang: function () { return LANG; },
                     setLang: function (l) { LANG = l; } };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
