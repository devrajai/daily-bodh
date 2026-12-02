/* Daily Bodh — love and friendship, in philosophy and in psychology.
 *
 * Two halves. The philosophers who thought hardest about what love and
 * friendship actually are, and the psychologists who tested what makes them
 * last. Each with what it says, why it matters, and its limit.
 *
 * Appends to the Shastra tab.
 *   <script src="love-friendship.js"></script>
 */
(function () {
  'use strict';

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  var PHIL_LOVE = [
    { name: 'Plato', work: 'Symposium, c. 385 BCE',
      says: 'Aristophanes tells a myth: humans were once whole beings with four legs and two faces, and Zeus split them for their arrogance. Each of us is now half, searching for the other. Diotima then gives a different account \u2014 love as a ladder, beginning with attraction to one beautiful body and climbing through all bodies, then beautiful minds, then ideas, ending at Beauty itself.',
      matters: 'It gives two answers at once to "why do we love". The myth says we love to become whole. The ladder says we love to climb. Most people feel both.',
      limit: 'The myth is a story, not an explanation, and the ladder ends in something impersonal \u2014 which is why Plato is often read as suspicious of actual lovers.' },
    { name: 'Aristotle', work: 'Nicomachean Ethics, Book VIII',
      says: 'There are three kinds of friendship, distinguished by what they are for: utility (you are useful to me), pleasure (you are enjoyable), and virtue (I care about you for your character). The first two end when the usefulness or the enjoyment does. Only the third is durable, and it takes time \u2014 which is why you cannot have many such friends.',
      matters: 'The most useful distinction ever made on the subject. Ask of any friendship what it is for, and you will know what would end it.',
      limit: 'He is describing an ideal of aristocratic leisure. It says little about family, and nothing about love as a passion.' },
    { name: 'Erich Fromm', work: 'The Art of Loving, 1956',
      says: 'Love is not a feeling you fall into but an art you practise. It has four elements: care, responsibility, respect and knowledge. Most people fail at love because they treat it as being loved \u2014 a problem of attractiveness \u2014 rather than as an activity of giving.',
      matters: 'It reframes the whole question from "how do I find the right person" to "how do I become capable of loving". That shift alone is worth the book.',
      limit: 'Written in the shadow of mid-century conformity and reads dated in places. He also says very little about what to do when the other person will not meet you.' },
    { name: 'C.S. Lewis', work: 'The Four Loves, 1960',
      says: 'Four Greek words for love, each distinct: storge (affection, the love of what is familiar), philia (friendship, love of a shared thing), eros (romantic desire), and agape (charity, unconditional giving). He argues friendship is the least celebrated and the most freely chosen \u2014 we cannot choose our family, and romantic love chooses us.',
      matters: 'Naming four things with one word stops a great deal of confusion. Most "love" arguments are really arguments about which of the four is meant.',
      limit: 'Openly Christian and prescriptive in the later chapters. His treatment of eros as needing to be ruled is a position, not a finding.' },
    { name: 'The bhakti tradition', work: 'Bhagavata Purana; Narada Bhakti Sutra',
      says: 'Love as devotion, ordered by five rasas: shanta (peaceful), dasya (servant), sakhya (friend), vatsalya (parental), and madhura (the beloved). The Gopis\u2019 longing for Krishna is held to be the highest because it is the most total \u2014 love that does not care for its own dignity.',
      matters: 'The most developed account of love as transformation rather than exchange. Where the Greek tradition climbs toward the impersonal, this one insists love is only known in relation.',
      limit: 'It is theological, and the madhura rasa has been read both as a metaphor for the soul and as licence \u2014 the tradition itself argues about this.' }
  ];

  var PHIL_FRIEND = [
    { name: 'Cicero', work: 'Laelius de Amicitia, 44 BCE',
      says: 'Friendship exists only between good people, and it is founded on virtue rather than advantage. He warns specifically against the flatterer \u2014 the friend who tells you what you want to hear \u2014 and against asking a friend to do something dishonourable, because that destroys the thing you are asking for.',
      matters: 'Two thousand years on, "do not ask a friend to compromise themselves for you" remains the sharpest single test of a friendship.',
      limit: 'His circle is narrow \u2014 Roman aristocratic men. He assumes friendship is a leisure activity.' },
    { name: 'Montaigne', work: 'Essays, 1580',
      says: 'On his friend \u00c9tienne de La Bo\u00e9tie: "Because it was he, because it was I." He refuses to explain the friendship by any cause \u2014 not usefulness, not shared interest, not even virtue. It simply was. He ranks it above romantic love, which he considered less free.',
      matters: 'The honest admission that the deepest friendships cannot be accounted for. Everything Aristotle lists as a cause, Montaigne says is beside the point.',
      limit: 'It is an elegy for one specific relationship, written after the friend\u2019s death. It generalises beautifully and may not generalise at all.' },
    { name: 'Buddhist metta', work: 'Metta Sutta; Visuddhimagga',
      says: 'Loving-kindness is a practice, not a mood. Begin with yourself, then someone you love, then a neutral person, then someone difficult, then all beings \u2014 because the near enemy of love is attachment, which looks identical and wants something back.',
      matters: 'The phrase "near enemy" is the most useful idea in the whole tradition. Jealousy mimics love; sentimentality mimics compassion; agreement mimics friendship.',
      limit: 'It aims at equanimity rather than intimacy. It does not tell you how to be a good friend to one specific person on one specific afternoon.' }
  ];

  var PSY_LOVE = [
    { name: 'Sternberg\u2019s triangular theory', work: '1986',
      says: 'Love has three components \u2014 intimacy (feeling close), passion (attraction), commitment (the decision to stay). Combinations produce eight kinds: liking (intimacy alone), infatuation (passion alone), empty love (commitment alone), romantic love (intimacy + passion), companionate love (intimacy + commitment), fatuous love (passion + commitment), consummate love (all three), and nonlove.',
      matters: 'It explains why two relationships that both look like "love" can feel completely different, and why commitment alone \u2014 empty love \u2014 is real and common.',
      limit: 'A description, not a prescription. It also tends to measure what people report, and people report poorly about their own relationships.' },
    { name: 'Passionate love fades \u2014 and that is normal', work: 'Hatfield & Berscheid, 1980s onward',
      says: 'Passionate love reliably declines over the first two to three years. Companionate love \u2014 affection, deep attachment, shared life \u2014 either holds or grows. Couples who expect the passion curve to stay flat read its normal decline as failure.',
      matters: 'This single finding would prevent a great deal of unnecessary misery if it were widely known. The drop is the rule, not a sign that you chose wrong.',
      limit: 'It is an average curve. Some couples maintain high passion for decades, and the research does not explain why.' },
    { name: 'The investment model', work: 'Rusbult, 1980s',
      says: 'Commitment depends on three things, not one: how satisfied you are, how much you have invested (time, shared friends, memories, children), and what you believe your alternatives are. You can be unhappy and still committed, or happy and still leave.',
      matters: 'It explains why people stay in relationships they describe as bad \u2014 low alternatives, high investment \u2014 without calling them irrational.',
      limit: 'It models commitment, not love. It has little to say about why one relationship feels alive and another merely persists.' },
    { name: 'Self-expansion', work: 'Arthur Aron, 1986 onward',
      says: 'We are drawn to people who expand our sense of who we are \u2014 new interests, new capacities, a larger self. Falling in love is a rapid expansion. The most durable couples keep expanding together, which is why shared novelty predicts satisfaction better than shared routine.',
      matters: 'It explains the specific misery of a relationship that has become entirely predictable, and it gives a concrete remedy: do something new together.',
      limit: 'Aron is describing a mechanism, not a moral. Expansion can also come from outside the relationship, which is where a lot of trouble starts.' }
  ];

  var PSY_FRIEND = [
    { name: 'What makes a friendship form', work: 'Proximity, similarity, disclosure',
      says: 'The strongest predictor of who becomes your friend is who you are near \u2014 a finding repeated since the 1950s, when researchers found people in a housing block were far more likely to befriend whoever lived by the stairs. After proximity comes similarity, and then self-disclosure: escalating exchanges of something real about yourself.',
      matters: 'It demotes chemistry to a minor role. Friendship is mostly built from repeated contact and honesty, both of which can be arranged.',
      limit: 'It describes formation, not depth. Plenty of close-proximity relationships never become friendships.' },
    { name: 'The 36 questions', work: 'Aron et al., 1997',
      says: 'A set of questions that escalate in intimacy, from "would you like to be famous" to "when did you last cry in front of someone". Pairs who worked through them reported significantly greater closeness than pairs who did small talk \u2014 and the effect held across strangers, and in one widely reported case, led to marriage.',
      matters: 'It shows closeness is a procedure as much as a discovery. The questions work because they force mutual vulnerability in a structured way.',
      limit: 'The famous "leads to love" result rests on a small study and one much-publicised anecdote. The general closeness effect replicates; the romance does not reliably follow.' },
    { name: 'Dunbar\u2019s layers', work: 'Robin Dunbar, 1990s onward',
      says: 'Human relationships are layered at roughly 5, 15, 50 and 150. About five people are intimate, fifteen are close, fifty are friends, and 150 is the outer edge of people you can genuinely know. The numbers hold across cultures and appear to be limited by how many relationships a brain can track.',
      matters: 'It explains why you cannot simply add more close friends, and why losing one of the inner five hurts more than it looks like it should.',
      limit: 'It is about capacity, not quality. The layer sizes are approximate and vary widely between people.' },
    { name: 'On the gender question', work: 'Meta-analytic evidence',
      says: 'The popular claim is that women\u2019s friendships are face-to-face and emotional while men\u2019s are side-by-side and activity-based. The averages do differ slightly on measures like self-disclosure. But as with most psychological gender differences, the distributions overlap heavily, and the difference within each group is far larger than the difference between the averages.',
      matters: 'It means "how men do friendship" and "how women do friendship" are unreliable guides. What predicts a good friendship \u2014 disclosure, reliability, showing up \u2014 is the same for everyone.',
      limit: 'This is a statement about averages and overlap, not a claim that no differences exist.' }
  ];

  function block(items, tone) {
    return items.map(function (x) {
      return '<div style="padding:11px 0;border-bottom:1px solid #eee">' +
        '<strong style="font-size:14px;color:var(--accent)">' + esc(x.name) + '</strong>' +
        '<div class="muted" style="font-size:12px;margin-top:1px">' + esc(x.work) + '</div>' +
        '<div style="margin-top:5px;font-size:13.5px">' + esc(x.says) + '</div>' +
        '<div style="margin-top:5px;font-size:13px;padding:7px 10px;background:' +
        (tone === 'psy' ? '#f5f9fd' : '#faf8fd') + ';border-radius:8px">' +
        '<strong>Why it matters:</strong> ' + esc(x.matters) + '</div>' +
        '<div class="muted" style="margin-top:4px;font-size:12.5px"><strong>Its limit:</strong> ' +
        esc(x.limit) + '</div></div>';
    }).join('');
  }

  function render() {
    var host = el('lovehost');
    if (!host) return;

    host.innerHTML =
      '<div class="card"><h3>Love \u2014 the philosophers</h3>' +
      '<p class="muted">Five accounts of what love actually is. They disagree with each other, and ' +
      'that disagreement is the useful part.</p>' +
      block(PHIL_LOVE, 'phil') + '</div>' +

      '<div class="card"><h3>Friendship \u2014 the philosophers</h3>' +
      '<p class="muted">Friendship gets less attention than love and has been thought about more ' +
      'clearly.</p>' +
      block(PHIL_FRIEND, 'phil') + '</div>' +

      '<div class="card"><h3>Love \u2014 the psychologists</h3>' +
      '<p class="muted">Testable claims, with the limits stated. Where a finding is contested, the ' +
      'card says so.</p>' +
      block(PSY_LOVE, 'psy') + '</div>' +

      '<div class="card"><h3>Friendship \u2014 the psychologists</h3>' +
      '<p class="muted">What the research actually finds about how friendships form, how many we can ' +
      'hold, and what keeps them.</p>' +
      block(PSY_FRIEND, 'psy') + '</div>' +

      '<div class="card"><h3>Where the two halves meet</h3>' +
      '<p style="font-size:13.5px">The philosophers and the psychologists are usually asking the same ' +
      'question from different ends. Aristotle says virtue friendship takes time; the research on ' +
      'self-disclosure says closeness is built by escalating honesty, which is the mechanism by which ' +
      'time does its work. Fromm says love is an activity of giving; the investment model says what ' +
      'you put in is what makes you stay. Cicero warns against the flatterer; the research on ' +
      'relationship maintenance finds that being told what you want to hear predicts decline.</p>' +
      '<p style="font-size:13.5px;margin-top:8px">None of them can tell you whether to stay in a ' +
      'particular relationship. They can tell you what to look at.</p>' +
      '<div class="warn">Nothing here is therapy. If a relationship involves fear, coercion, or a ' +
      'sense that you cannot leave, the useful thing is a qualified person, not a passage from ' +
      'Aristotle.</div></div>';
  }

  function attach() {
    var sec = el('shastra') || el('jyotish');
    if (!sec) return;
    var host = el('lovehost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'lovehost';
      sec.appendChild(host);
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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
