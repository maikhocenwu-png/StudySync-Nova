// Brooklyn College Computer and Information Science (CISC) courses used by StudySync Nova.
//
// Course codes and titles come from the department's undergraduate course list:
// https://brooklyncisdept.github.io/brochures/UndergradContent/courses.html
// The topics are an outline of what such a course usually covers. Check them against your own
// syllabus and edit freely. Run `node seed.js` after any change: it only adds what is missing.
//
// Left out on purpose: business and multimedia electives, special topics, and independent study,
// because they have no fixed content to quiz on.

module.exports = [
  // ---------- Introductory ----------
  { code: 'CISC 1110', name: 'Introduction to Computing Using C++', topics: [
    'Variables and Data Types', 'Input and Output', 'Conditionals', 'Loops', 'Functions', 'Arrays', 'Strings', 'Pointers and References'] },
  { code: 'CISC 1115', name: 'Introduction to Computing Using Java', topics: [
    'Variables and Data Types', 'Conditionals and Loops', 'Methods', 'Arrays and ArrayLists', 'Strings', 'Classes and Objects', 'Inheritance Basics', 'Exceptions'] },
  { code: 'CISC 1215', name: 'Introduction to Programming Using Python', topics: [
    'Variables and Data Types', 'Conditionals and Loops', 'Functions', 'Lists, Tuples and Dictionaries', 'Strings', 'File Handling', 'Modules and Libraries', 'Basic Object-Oriented Programming'] },
  { code: 'CISC 2210', name: 'Introduction to Discrete Structures', topics: [
    'Logic and Truth Tables', 'Sets', 'Functions and Relations', 'Proof Techniques', 'Mathematical Induction', 'Counting and Combinatorics', 'Probability Basics', 'Graphs and Trees', 'Recurrence Relations'] },
  { code: 'CISC 2820W', name: 'Computers and Ethics', topics: [
    'Privacy and Surveillance', 'Intellectual Property and Copyright', 'Software Safety and Liability', 'Professional Codes of Ethics', 'Bias and Fairness in Algorithms', 'Free Speech and Censorship Online', 'Computer Crime and Security', 'Automation and the Future of Work'] },
  { code: 'CISC 2830', name: 'Introduction to Natural Language Processing', topics: [
    'Tokenization and Text Preprocessing', 'Regular Expressions', 'N-gram Language Models', 'Part-of-Speech Tagging', 'Parsing and Grammars', 'Word Embeddings', 'Text Classification', 'Evaluation Metrics for NLP'] },

  // ---------- Programming and software ----------
  { code: 'CISC 3110', name: 'Advanced Programming Techniques', topics: [
    'Pointers and Dynamic Memory', 'Classes and Operator Overloading', 'Inheritance and Virtual Functions', 'Templates', 'Exceptions', 'Recursion', 'Linked Structures', 'File and Stream I/O'] },
  { code: 'CISC 3115', name: 'Introduction to Modern Programming Techniques', topics: [
    'Object-Oriented Programming', 'Inheritance', 'Interfaces', 'Polymorphism', 'Exception Handling', 'Generics', 'Collections Framework', 'File Input and Output', 'Recursion'] },
  { code: 'CISC 3120', name: 'Design and Implementation of Software Applications 1', topics: [
    'Software Design Principles', 'UML Diagrams', 'Design Patterns', 'GUI Programming', 'Event-Driven Programming', 'Testing and Debugging', 'Version Control', 'Databases in Applications'] },
  { code: 'CISC 3130', name: 'Data Structures', topics: [
    'Linked Lists', 'Stacks and Queues', 'Trees', 'Hash Tables', 'Sorting Algorithms',
    'Algorithm Analysis and Big-O', 'Recursion', 'Heaps and Priority Queues', 'Graphs and Graph Traversal', 'Searching Algorithms'] },
  { code: 'CISC 3140', name: 'Design and Implementation of Large-Scale Web Applications', topics: [
    'REST APIs', 'Databases', 'Authentication',
    'HTTP and the Web', 'HTML and CSS', 'JavaScript and the DOM', 'Server-Side Frameworks', 'Web Security', 'Deployment and Scaling'] },
  { code: 'CISC 3142', name: 'Programming Paradigms in C++', topics: [
    'Templates and Generic Programming', 'STL Containers and Iterators', 'STL Algorithms', 'Smart Pointers and RAII', 'Move Semantics', 'Lambda Expressions', 'Exceptions and Error Handling', 'Concurrency Basics'] },
  { code: 'CISC 3144', name: 'Modern JavaScript', topics: [
    'Variables, Scope and Closures', 'Functions and Arrow Functions', 'Objects and Prototypes', 'Classes and Modules', 'Promises and async/await', 'The Event Loop', 'The DOM and Events', 'Node.js Basics'] },
  { code: 'CISC 3146', name: 'Engineering Mobile Software Applications', topics: [
    'Mobile App Architecture', 'UI Layouts and Navigation', 'App Lifecycle', 'State Management', 'Networking and APIs', 'Local Data Storage', 'Permissions and Sensors', 'Testing and Publishing'] },
  { code: 'CISC 3150', name: 'Object-Oriented Programming', topics: [
    'Classes and Encapsulation', 'Inheritance', 'Polymorphism and Abstract Classes', 'Interfaces', 'SOLID Design Principles', 'Design Patterns', 'Exceptions', 'Generics'] },
  { code: 'CISC 3160', name: 'Programming Languages', topics: [
    'Syntax and Grammars', 'Names, Scope and Binding', 'Type Systems', 'Functional Programming', 'Object-Oriented Languages', 'Logic Programming', 'Parameter Passing', 'Memory Management'] },
  { code: 'CISC 3171', name: 'Introduction to Software Engineering', topics: [
    'Software Development Life Cycles', 'Agile and Scrum', 'Requirements Engineering', 'UML and Software Design', 'Testing and Quality Assurance', 'Version Control and Code Review', 'Maintenance and Refactoring', 'Project Management and Estimation'] },

  // ---------- Theory and algorithms ----------
  { code: 'CISC 3220', name: 'Analysis of Algorithms', topics: [
    'Asymptotic Analysis', 'Divide and Conquer', 'Recurrences and the Master Theorem', 'Greedy Algorithms', 'Dynamic Programming', 'Shortest Paths and Spanning Trees', 'NP-Completeness'] },
  { code: 'CISC 3230', name: 'Theoretical Computer Science', topics: [
    'Finite Automata', 'Regular Expressions and Languages', 'Pumping Lemma', 'Context-Free Grammars', 'Pushdown Automata', 'Turing Machines', 'Decidability and the Halting Problem', 'Complexity Classes P and NP'] },
  { code: 'CISC 3240', name: 'Cryptography and Cryptanalysis', topics: [
    'Classical Ciphers', 'Modular Arithmetic and Number Theory', 'Symmetric Encryption', 'Public-Key Cryptography and RSA', 'Hash Functions', 'Digital Signatures', 'Key Exchange', 'Cryptanalysis Basics'] },

  // ---------- Systems and networks ----------
  { code: 'CISC 3310', name: 'Principles of Computer Architecture', topics: [
    'Number Systems and Data Representation', 'Boolean Logic and Gates', 'Instruction Set Architecture', 'CPU Datapath and Control', 'Pipelining', 'Memory Hierarchy and Caches', 'Input/Output and Buses', 'Assembly Language Basics'] },
  { code: 'CISC 3320', name: 'Operating Systems', topics: [
    'Processes and Threads', 'CPU Scheduling', 'Synchronization and Semaphores', 'Deadlocks', 'Memory Management and Paging', 'Virtual Memory', 'File Systems', 'I/O and Disk Scheduling'] },
  { code: 'CISC 3325', name: 'Information Security', topics: [
    'Security Principles and the CIA Triad', 'Authentication and Access Control', 'Malware', 'Network Attacks and Defenses', 'Web Application Vulnerabilities', 'Cryptography in Practice', 'Buffer Overflows and Software Security', 'Security Policy and Risk'] },
  { code: 'CISC 3330', name: 'Foundations of Parallel and Distributed Computing', topics: [
    'Parallel Architectures', 'Threads and Shared Memory', 'Race Conditions and Synchronization', 'Message Passing', 'Distributed System Models', 'Consensus and Fault Tolerance', 'Speedup and Amdahl\'s Law', 'Data-Parallel Programming'] },
  { code: 'CISC 3340', name: 'Computer Networks and Protocols', topics: [
    'Network Layers and Models', 'HTTP and DNS', 'TCP and UDP', 'Flow and Congestion Control', 'IP Addressing and Subnetting', 'Routing Algorithms', 'Link Layer and Ethernet', 'Wireless and Network Security'] },
  { code: 'CISC 3345', name: 'Computer Networks', topics: [
    'Network Layers and Models', 'HTTP and DNS', 'TCP and UDP', 'Flow and Congestion Control', 'IP Addressing and Subnetting', 'Routing Algorithms', 'Link Layer and Ethernet'] },
  { code: 'CISC 3390', name: 'Compiler Construction', topics: [
    'Lexical Analysis', 'Finite Automata for Scanners', 'Top-Down Parsing', 'Bottom-Up Parsing', 'Parse Trees and Syntax Trees', 'Semantic Analysis and Type Checking', 'Intermediate Code', 'Code Generation and Optimization'] },
  { code: 'CISC 4331', name: 'System and Network Administration', topics: [
    'Linux Command Line', 'Users and Permissions', 'Services and Daemons', 'Network Configuration', 'DNS and Web Servers', 'Backup and Recovery', 'Monitoring and Logging', 'Automation with Shell Scripts'] },

  // ---------- AI, graphics, interaction and data ----------
  { code: 'CISC 3410', name: 'Artificial Intelligence', topics: [
    'Intelligent Agents', 'Uninformed Search', 'Informed Search and A*', 'Constraint Satisfaction', 'Game Playing and Minimax', 'Knowledge Representation and Logic', 'Probabilistic Reasoning', 'Planning'] },
  { code: 'CISC 3440', name: 'Machine Learning', topics: [
    'Supervised vs Unsupervised Learning', 'Linear Regression', 'Logistic Regression and Classification', 'Decision Trees', 'Neural Networks', 'Overfitting and Regularization', 'Model Evaluation and Cross-Validation', 'Clustering'] },
  { code: 'CISC 3620', name: 'Computer Graphics', topics: [
    'Coordinate Systems and Transformations', 'The Graphics Pipeline', 'Rasterization', 'Lighting and Shading', 'Texture Mapping', 'Camera and Projection', 'Ray Tracing', 'Curves and Surfaces'] },
  { code: 'CISC 3650', name: 'Human-Computer Interaction', topics: [
    'Usability Heuristics', 'User-Centered Design', 'User Research and Interviews', 'Prototyping', 'Evaluating Interfaces', 'Accessibility', 'Human Factors and Cognition', 'Visual Design Principles'] },
  { code: 'CISC 3660', name: 'Game Programming', topics: [
    'The Game Loop', 'Sprites and Animation', 'Input Handling', 'Collision Detection', 'Physics Basics', 'Game AI', 'Sound and Assets', 'Game Architecture'] },
  { code: 'CISC 3667', name: 'Game Design and Development', topics: [
    'Game Design Fundamentals', 'Game Mechanics and Balance', 'Level Design', 'Prototyping and Playtesting', 'Game Engines and Unity', 'Scripting and Components', 'UI and UX in Games', 'Game Production and Teamwork'] },
  { code: 'CISC 3810', name: 'Database Systems', topics: [
    'The Relational Model', 'SQL Queries', 'Joins and Aggregation', 'ER Diagrams and Database Design', 'Normalization', 'Transactions and ACID', 'Indexing', 'Concurrency Control'] }
];
