const enc = encodeURIComponent;

// Hand-picked pages. They apply only to the course they were chosen for, so a topic with a similar
// name in another course (for example "Parse Trees" in Compilers) never gets the wrong page.
const CURATED = [
  { course: 'CISC 3130', match: /linked list|stack|queue/i, label: 'VisuAlgo: lists, stacks and queues (animations)', url: 'https://visualgo.net/en/list' },
  { course: 'CISC 3130', match: /^trees?$|binary (search )?trees?|\bbst\b/i, label: 'VisuAlgo: binary search trees (animations)', url: 'https://visualgo.net/en/bst' },
  { course: 'CISC 3130', match: /hash/i, label: 'VisuAlgo: hash tables (animations)', url: 'https://visualgo.net/en/hashtable' },
  { course: 'CISC 3130', match: /sort/i, label: 'VisuAlgo: sorting algorithms (animations)', url: 'https://visualgo.net/en/sorting' }
];

// Study links for a topic. The search links are built from the topic title, so they always work.
// We never ask the AI for web addresses, because it can invent pages that do not exist.
function studyResources(topicTitle, courseCode = '') {
  const topic = String(topicTitle || '').trim();
  if (!topic) return [];
  const curated = CURATED
    .filter(c => c.course === courseCode && c.match.test(topic))
    .map(({ label, url }) => ({ label, url }));
  return [
    ...curated,
    { label: 'Search YouTube for videos', url: `https://www.youtube.com/results?search_query=${enc(topic + ' computer science explained')}` },
    { label: 'Search Google for tutorials', url: `https://www.google.com/search?q=${enc(topic + ' computer science tutorial')}` },
    { label: 'Look it up on Wikipedia', url: `https://en.wikipedia.org/w/index.php?search=${enc(topic)}` }
  ];
}

module.exports = { studyResources };
