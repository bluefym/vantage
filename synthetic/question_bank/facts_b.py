"""Authored concept sheets, part B. Format as in facts_a.py."""

FACTS = {
"statistics": """
1 | mean | The sum of values divided by how many values there are. | sum ; divide|count|number of
1 | median | The middle value when data is sorted. | middle ; sorted|order
1 | mode | The value that appears most often. | most often|most frequent|frequency ; value
1 | range | The difference between the largest and smallest values. | largest|max ; smallest|min ; difference
1 | sample | A subset of a population used to draw conclusions about it. | subset|part ; population
1 | outlier | A value far from the rest of the data. | far|unusual|extreme ; rest|data
2 | standard deviation | How far values typically spread from the mean. | spread|dispersion|variation ; mean|average
2 | correlation | A measure of how strongly two variables move together, from -1 to 1. | two variables|together|relationship ; -1|strength|linear
2 | normal distribution | A symmetric bell-shaped distribution defined by its mean and standard deviation. | bell|symmetric ; mean|standard deviation
2 | percentile | The value below which a given percentage of observations fall. | percentage|percent ; below|fall
2 | z-score | How many standard deviations a value is from the mean. | standard deviation ; mean|from
2 | sampling bias | When the sample systematically differs from the population it should represent. | systematic|unrepresentative|differ ; population|sample
3 | p-value | The probability of data at least this extreme if the null hypothesis were true. | probability ; null hypothesis|null ; extreme
3 | confidence interval | A range that would contain the true parameter in a stated share of repeated samples. | range|interval ; true|parameter ; repeated|95
3 | type I error | Rejecting a true null hypothesis, a false positive. | reject ; true null|false positive
3 | central limit theorem | Sample means tend toward a normal distribution as sample size grows. | sample mean|means ; normal ; size|large|grows
3 | correlation vs causation | Two variables moving together does not show that one causes the other. | together|correlat ; cause|causal
3 | statistical power | The probability that a test detects an effect that really exists. | probability|chance ; detect|find ; effect|real
""",
"pandas": """
1 | DataFrame | A two-dimensional table of labelled rows and columns. | table|two-dimensional ; row|column|label
1 | Series | A one-dimensional labelled array, such as a single column. | one-dimensional|single column ; label|index|array
1 | read_csv | Loads a CSV file into a DataFrame. | load|read ; csv|file
1 | head() | Returns the first few rows of a DataFrame. | first|top ; rows
1 | column selection | Picking columns with df['col'] or df[['a', 'b']]. | column ; bracket|select|pick
1 | shape | A tuple giving the number of rows and columns. | rows ; columns ; number|count|tuple
2 | groupby | Splits data into groups, applies a function, and combines the results. | split|group ; apply|aggregate ; combine
2 | merge | Joins two DataFrames on matching key columns. | join|combine ; key|matching|column
2 | loc vs iloc | loc selects by label; iloc selects by integer position. | label ; position|integer
2 | missing values | Represented as NaN and handled with isna, fillna or dropna. | nan|na ; fillna|dropna|isna
2 | boolean indexing | Filtering rows with a condition such as df[df['age'] > 30]. | filter|condition ; row|boolean|mask
2 | apply | Runs a function on each row or column. | function ; each|row|column
3 | vectorisation | Operating on whole columns at once instead of looping in Python, for speed. | whole column|array|at once ; loop|speed|faster
3 | pivot_table | Reshapes data into a summary grid with an aggregation per cell. | reshape|grid|summary ; aggregat
3 | SettingWithCopyWarning | A warning that you may be modifying a copy rather than the original DataFrame. | copy ; original|modify|view
3 | categorical dtype | Stores repeated strings as integer codes to save memory and speed grouping. | repeated|category|codes ; memory|speed
3 | method chaining | Writing several operations as one readable pipeline of calls. | chain|pipeline|sequence ; readable|calls
3 | resample | Changes the frequency of time-series data, such as daily to monthly. | frequency|time ; daily|monthly|aggregate
""",
"data-visualization": """
1 | bar chart | Compares quantities across categories with bars. | compare|comparison ; categor
1 | line chart | Shows how a value changes over time. | over time|trend|time ; change|value
1 | scatter plot | Plots two numeric variables as points to show their relationship. | two|points ; relationship|correlation
1 | histogram | Shows the distribution of one numeric variable using bins. | distribution ; bins|ranges
1 | axis label | Text naming what an axis measures and its unit. | name|label|text ; unit|measure
1 | legend | A key explaining which colour or symbol represents which series. | key|explain ; colour|symbol|series
2 | box plot | Summarises a distribution with its median, quartiles and outliers. | median ; quartile ; outlier
2 | colour for meaning | Using colour only to encode data or status, not decoration. | encode|meaning|status ; decoration|not decorative
2 | truncated axis | A y-axis not starting at zero, which can exaggerate differences in bar charts. | zero|start ; exaggerat|mislead|bar
2 | small multiples | A grid of similar small charts sharing scales for easy comparison. | grid|many|repeated ; same scale|share|compare
2 | heatmap | Shows values in a matrix using colour intensity. | matrix|grid ; colour|intensity
2 | data-ink ratio | The share of a chart's ink that shows data rather than decoration. | ink|share|proportion ; data|decoration
3 | colour-blind safe palette | Colours that stay distinguishable for common colour-vision deficiencies. | distinguish|different ; colour-blind|deficien|vision
3 | log scale | An axis where equal steps represent equal ratios, useful for wide ranges. | ratio|multiplicative|orders of magnitude ; wide|range
3 | dual-axis chart risk | Two y-axes can imply a relationship that depends only on arbitrary scaling. | two axes|dual ; scale|arbitrary|mislead
3 | aggregation choice | Mean, median or sum can tell different stories about the same data. | mean|median|sum ; different|story|mislead
3 | annotation | Text on the chart that points out what matters in the data. | text|label|note ; point out|highlight|explain
3 | overplotting | Too many overlapping points hide the pattern; fixes include transparency or binning. | overlap|too many|hidden ; transparen|alpha|bin|sample
""",
"machine-learning-basics": """
1 | supervised learning | Learning from examples that have known labels. | label|labelled ; examples|known
1 | feature | An input variable the model uses to make a prediction. | input|variable ; predict
1 | label | The target value a model learns to predict. | target|output|answer ; predict
1 | training set | The data used to fit the model. | fit|train|learn ; data
1 | classification | Predicting a category, such as spam or not spam. | category|class|categor ; predict
1 | regression | Predicting a continuous number, such as a price. | continuous|number|numeric ; predict
2 | overfitting | Fitting noise in the training data, so the model does poorly on new data. | noise|memoris|too closely ; new data|unseen|generalis
2 | test set | Held-out data used only to estimate performance on unseen data. | held-out|unseen|separate ; estimate|evaluate|performance
2 | unsupervised learning | Finding structure in data without labels, such as clusters. | without labels|unlabelled|no labels ; structure|cluster|pattern
2 | decision tree | A model that splits data with a sequence of feature-based questions. | split|question|branch ; feature|rule
2 | feature scaling | Putting features on similar ranges, for example with standardisation. | range|scale ; standardis|normalis
2 | k-nearest neighbours | Predicts from the labels of the closest training examples. | closest|nearest|neighbour ; distance|label
3 | bias-variance trade-off | Simple models underfit (bias) and complex ones overfit (variance). | bias|underfit ; variance|overfit ; simple|complex
3 | regularisation | Penalising model complexity to reduce overfitting. | penal|constrain ; complexity|overfit|weights
3 | cross-validation | Rotating which fold is held out to get a more reliable performance estimate. | fold|k-fold|rotate ; estimate|reliable|performance
3 | data leakage | Information from the test set or future leaking into training. | test|future|target ; leak|training|information
3 | class imbalance | When one class is far rarer, making accuracy misleading. | rare|imbalanc|minority ; accuracy|mislead
3 | gradient descent | Iteratively adjusting parameters in the direction that reduces the loss. | iterative|step|adjust ; loss|error ; gradient|direction|downhill
""",
"experiment-design": """
1 | hypothesis | A testable statement about what you expect to happen. | testable|statement|prediction ; expect
1 | control group | The group that does not receive the change, used for comparison. | no change|not receive|unchanged ; compar|baseline
1 | treatment group | The group that receives the change being tested. | receive|exposed|gets ; change|treatment
1 | metric | A measurable quantity used to judge the outcome. | measur|quantity|number ; outcome|success
1 | A/B test | Comparing two versions by randomly showing each to different users. | two versions|compare|variant ; random|users
1 | sample size | The number of units, such as users, in the experiment. | number|count ; users|units|participants
2 | randomisation | Assigning units to groups by chance so groups are comparable. | chance|random ; comparable|unbiased|balance
2 | confounding variable | A factor that affects both treatment and outcome, distorting the result. | both|affects ; outcome|treatment|distort
2 | primary metric | The single metric chosen in advance to decide success. | single|one|main ; in advance|before|decide
2 | minimum detectable effect | The smallest change the experiment is sized to detect reliably. | smallest|minimum ; detect|effect|change
2 | guardrail metric | A metric watched to make sure the change does not cause harm elsewhere. | harm|safety|protect ; elsewhere|other|watch
2 | baseline | The value of the metric before or without the change. | before|without|current ; value|metric
3 | peeking | Repeatedly checking results and stopping early, which inflates false positives. | stop early|repeatedly check|early ; false positive|inflate
3 | novelty effect | Users react to something new, so early results may not last. | new|novel ; temporary|not last|early
3 | multiple comparisons | Testing many metrics raises the chance that one looks significant by luck. | many|multiple ; chance|luck|false positive
3 | power analysis | Calculating the sample size needed to detect an effect with given confidence. | sample size ; detect|effect|power
3 | unit of randomisation | The entity assigned to groups, such as user or session, which must match analysis. | user|session|entity ; assign|match|analysis
3 | Simpson's paradox | A trend in subgroups reverses when the groups are combined. | subgroup|group ; revers|combined|aggregate
""",
"networking": """
1 | IP address | A numeric label that identifies a device on a network. | identif|label|address ; device|network
1 | router | A device that forwards packets between networks. | forward|route ; packet|between network
1 | DNS | Translates domain names into IP addresses. | domain|name ; ip|address|translate|resolve
1 | port | A number that identifies a specific service on a host. | number ; service|application|process
1 | LAN | A network covering a small area such as a home or office. | small|local|home|office ; network
1 | packet | A small unit of data sent across a network. | unit|chunk|small ; data
2 | TCP | A connection-oriented protocol with reliable, ordered delivery. | reliable|ordered|guarantee ; connection
2 | UDP | A connectionless protocol with low overhead and no delivery guarantee. | connectionless|no connection ; no guarantee|unreliable|fast|low overhead
2 | subnet | A logical division of an IP network defined by a mask. | division|segment|part ; mask|cidr
2 | NAT | Maps private addresses to a public address so many devices share one IP. | private ; public|share|translate
2 | DHCP | Automatically assigns IP addresses and settings to devices. | automatic|assign ; ip|address
2 | firewall | Filters traffic using rules about addresses, ports and protocols. | filter|block|allow ; rule|traffic
3 | TCP three-way handshake | SYN, SYN-ACK, ACK exchange that opens a TCP connection. | syn ; ack ; connection|open|establish
3 | OSI model | A seven-layer model describing how network functions stack. | seven|7|layer ; model|stack
3 | CIDR notation | Writes a network as an address plus prefix length, like 10.0.0.0/24. | prefix|slash|/24 ; network|address|length
3 | ARP | Resolves an IP address to a MAC address on a local network. | mac ; ip|resolve|map
3 | BGP | The routing protocol that exchanges routes between autonomous systems on the internet. | autonomous system|as|isp ; route|routing|internet
3 | latency vs bandwidth | Latency is delay; bandwidth is how much data can flow per second. | delay|time ; amount|capacity|throughput|per second
""",
"linux": """
1 | ls | Lists the files in a directory. | list ; file|directory
1 | cd | Changes the current working directory. | change ; directory|folder
1 | root user | The superuser account with full control of the system. | superuser|admin|full ; control|privilege
1 | home directory | A user's personal folder, shown as ~. | personal|user ; folder|~
1 | sudo | Runs a command with another user's privileges, usually root. | privilege|root|admin ; run|command
1 | man page | Built-in documentation for a command, opened with man. | documentation|manual|help ; command
2 | file permissions | Read, write and execute rights for owner, group and others. | read|write|execute ; owner|group|others
2 | chmod | Changes a file's permission bits. | change ; permission|mode
2 | pipe | Sends one command's output into another command's input with |. | output ; input|another command
2 | process | A running instance of a program, with its own PID. | running|instance ; pid|program
2 | grep | Searches text for lines matching a pattern. | search|find|match ; pattern|line|text
2 | environment variables | Named values like PATH that configure the shell and programs. | path|named value|variable ; configur|shell
3 | systemd | The init system that starts and manages services and their logs. | init|start ; service|manage|unit
3 | file descriptor | An integer handle for an open file or socket; 0, 1 and 2 are stdin, stdout and stderr. | handle|integer ; stdin|stdout|stderr|open file
3 | inode | A structure storing a file's metadata and data locations, but not its name. | metadata ; name|filename|not the name
3 | signals | Notifications like SIGTERM or SIGKILL sent to processes. | sigterm|sigkill|signal ; process|notify
3 | cron | Schedules commands to run at set times. | schedule|scheduled ; time|periodic|recurring
3 | load average | The average number of processes running or waiting for CPU over 1, 5 and 15 minutes. | processes|runnable|waiting ; cpu ; 1|5|15|minutes
""",
"threat-analysis": """
1 | threat | A potential cause of an unwanted incident. | potential|possible ; incident|harm|unwanted
1 | vulnerability | A weakness that could be exploited. | weakness|flaw ; exploit
1 | risk | The likelihood of a threat exploiting a vulnerability and its impact. | likelihood|probability ; impact
1 | phishing | Tricking people into revealing information or running malware through deceptive messages. | trick|deceptive|fake ; message|email|reveal
1 | malware | Software designed to cause harm, such as ransomware or spyware. | software ; harm|malicious
1 | asset | Something of value to protect, such as data or systems. | value|valuable ; protect|data|system
2 | threat actor | A person or group behind an attack, with a motive and capability. | person|group ; attack|motive
2 | attack surface | All the points where an attacker could try to get in. | points|entry ; attacker|exposed
2 | indicator of compromise | Evidence such as a hash or IP that suggests a system was breached. | evidence|artifact|hash|ip ; breach|compromise
2 | STRIDE | A threat-modelling checklist: spoofing, tampering, repudiation, information disclosure, denial of service, elevation of privilege. | spoofing|tampering|repudiation ; threat model|checklist
2 | social engineering | Manipulating people rather than systems to gain access. | manipulat|people|human ; access|trick
2 | least privilege | Giving each user or process only the access it needs. | only|minimum|least ; access|need|permission
3 | MITRE ATT&CK | A knowledge base of adversary tactics and techniques from real attacks. | tactic|technique ; adversary|knowledge base
3 | kill chain | The stages of an attack from reconnaissance to action on objectives. | stage|step|phase ; reconnaissance|objective
3 | threat modelling | Systematically finding what can go wrong in a design and how to mitigate it. | systematic|design ; mitigat|what can go wrong
3 | lateral movement | An attacker moving from one compromised system to others in the network. | move|spread|pivot ; system|network|other
3 | TTPs | Tactics, techniques and procedures that describe how an attacker operates. | tactic ; technique|procedure ; attacker|behaviour
3 | risk rating | Combining likelihood and impact to prioritise which threats to address first. | likelihood ; impact ; priorit
""",
"cryptography-basics": """
1 | encryption | Turning readable data into ciphertext that needs a key to read. | ciphertext|unreadable|scramble ; key
1 | decryption | Turning ciphertext back into readable plaintext with a key. | plaintext|readable ; key|ciphertext
1 | hash function | Maps data to a fixed-size digest that is hard to reverse. | fixed|digest ; reverse|one-way
1 | key | A secret value used by an algorithm to encrypt or decrypt. | secret|value ; encrypt|decrypt|algorithm
1 | plaintext | The original readable data before encryption. | original|readable ; before encrypt
1 | password hashing | Storing a slow, salted hash of a password instead of the password itself. | hash ; salt|slow ; instead|not store
2 | symmetric encryption | One shared key both encrypts and decrypts, as in AES. | same key|shared|one key ; aes
2 | asymmetric encryption | A public key encrypts and a private key decrypts, as in RSA. | public ; private ; rsa|pair
2 | salt | Random data added to a password before hashing so equal passwords hash differently. | random ; differ|unique|rainbow
2 | digital signature | Proves who signed data and that it was not changed, using a private key. | private key|sign ; integrity|not changed|authentic
2 | TLS | The protocol that secures HTTPS with encryption and certificates. | https|secure ; certificate|encrypt
2 | certificate | Binds a public key to an identity, signed by a certificate authority. | public key ; identity|domain ; authority|ca|signed
3 | forward secrecy | Session keys are not derivable from a long-term key, so past traffic stays safe if it leaks. | session key|ephemeral ; past|long-term|leak
3 | nonce | A number used once to keep encryptions or messages unique. | once|unique ; replay|number
3 | HMAC | A hash-based code using a secret key to verify integrity and authenticity. | secret key|key ; hash ; integrity|authentic
3 | key exchange | A method, such as Diffie-Hellman, for two parties to agree a shared key over an open channel. | diffie-hellman|agree ; shared key|open channel
3 | bcrypt | A deliberately slow password-hashing function with a work factor. | slow|work factor|cost ; password
3 | authenticated encryption | Encryption that also verifies integrity, such as AES-GCM. | integrity|tamper ; gcm|aead|verify
""",
"web-security": """
1 | HTTPS | Encrypts traffic between browser and server with TLS. | encrypt ; browser|server|tls
1 | password policy | Rules for password length and reuse that make accounts harder to break. | length|reuse|rule ; account|password
1 | input validation | Checking that user input matches expected rules before using it. | check|validate ; input|expected
1 | session cookie | A cookie that identifies a signed-in user between requests. | cookie ; signed-in|session|identif
1 | two-factor authentication | Requiring a second proof of identity in addition to a password. | second|additional|two ; identity|password|factor
1 | security update | A patch that fixes a known vulnerability. | patch|fix ; vulnerab
2 | SQL injection | Untrusted input changes a database query; prevented with parameterised queries. | query|database ; parameteri|prepared|untrusted input
2 | cross-site scripting (XSS) | An attacker injects script that runs in other users' browsers. | inject|script ; browser|other user
2 | CSRF | A forged request from another site that rides on a user's existing session. | forged|another site|cross-site ; session|cookie
2 | HttpOnly cookie | A cookie flag that stops JavaScript from reading the cookie. | javascript|script ; read|access|steal
2 | output encoding | Escaping data before placing it in HTML so it is not run as code. | escape|encode ; html|code|script
2 | brute force protection | Lockouts or rate limits that slow repeated password guessing. | lockout|rate limit|slow ; guess|attempt
3 | Content Security Policy | A header that restricts where scripts and other resources may load from. | header ; script|resource|source|restrict
3 | SameSite cookie | A cookie attribute that limits sending the cookie on cross-site requests. | cross-site ; csrf|limit|request
3 | IDOR | Accessing another user's record by changing an identifier because ownership is not checked. | identifier|id ; ownership|authoris|another user
3 | SSRF | Tricking a server into making requests to internal or unintended addresses. | server|request ; internal|unintended
3 | security headers | Response headers such as HSTS and X-Content-Type-Options that harden the browser. | hsts|x-content-type|header ; browser|harden
3 | OWASP Top 10 | A widely used list of the most critical web application security risks. | list|ranking ; web application|risks
""",
"scripting": """
1 | script | A small program that automates a task. | automat|task ; small|program
1 | variable | A named value a script can store and reuse. | named|store ; value|reuse
1 | loop | Repeats steps for each item or until a condition is met. | repeat ; each|until|condition
1 | conditional | Runs different steps depending on whether a condition is true. | condition|if ; different|true
1 | command-line argument | A value passed to a script when it is run. | passed|given|input ; run|start
1 | comment | A note in code ignored when the script runs. | note|explain ; ignored|not run
2 | exit code | A number a script returns; zero usually means success. | number|status ; zero|success
2 | regular expression | A pattern language for matching and extracting text. | pattern ; match|extract|text
2 | reading a file | Opening a file and processing it line by line. | open ; line|process
2 | function | A named block of reusable steps within a script. | named|reusable ; block|steps
2 | error handling | Detecting and responding to failures instead of continuing blindly. | detect|catch ; failure|error
2 | logging | Writing timestamped messages about what a script did. | message|record|write ; timestamp|what happened
3 | idempotent script | A script that can run many times with the same end result. | same result|same state ; many times|repeat|rerun
3 | parsing structured output | Reading JSON or CSV output with a parser rather than fragile text slicing. | json|csv|parser ; fragile|reliable
3 | subprocess | Running another program from a script and capturing its output. | run|launch ; program|command ; capture|output
3 | input sanitisation | Cleaning untrusted input before using it in commands or paths. | untrusted|clean|sanitis ; command|path|injection
3 | automation scheduling | Running scripts on a schedule with cron or a task scheduler. | cron|schedule ; regular|recurring|time
3 | dry run | A mode that shows what a script would change without changing anything. | without changing|preview|simulate ; would
""",
"incident-response": """
1 | incident | An event that harms or threatens the security of systems or data. | event ; harm|threat|security
1 | alert | A notification that something may need investigation. | notification|signal ; investigat
1 | log | A timestamped record of events from a system. | record|timestamp ; event
1 | containment | Limiting the spread and impact of an incident. | limit|stop|isolate ; spread|impact
1 | escalation | Passing an incident to someone with more authority or expertise. | pass|raise|hand ; authority|expertise|senior
1 | backup | A copy of data kept so it can be restored after loss. | copy ; restore|recover
2 | incident response plan | A documented process for detecting, responding to and recovering from incidents. | document|process|plan ; detect|respond|recover
2 | triage | Quickly assessing severity to decide what to handle first. | assess|severity ; priorit|first
2 | eradication | Removing the cause of an incident, such as malware or a compromised account. | remov|eliminat ; cause|malware
2 | recovery | Restoring systems to normal operation and confirming they are clean. | restor|normal ; operation|clean|confirm
2 | chain of custody | A record of who handled evidence and when. | record|document ; evidence ; who|when
2 | SIEM | A system that collects and correlates logs to detect incidents. | collect|aggregate ; correlat|detect ; log
3 | post-incident review | A blameless review of what happened and how to prevent it recurring. | blameless|review|lessons ; prevent|recur|improve
3 | volatile evidence | Data like memory that is lost on shutdown, so it is collected first. | memory|ram ; lost|shutdown ; first|order
3 | playbook | Step-by-step procedures for responding to a specific type of incident. | step|procedure ; specific|type
3 | mean time to detect | The average time between an incident starting and being detected. | average|time ; detect|discover
3 | severity levels | A scale that sets response speed and who is involved. | scale|level ; response|speed|involved
3 | indicators of compromise sharing | Sending IOCs to others so they can detect the same attack. | share|send ; detect|others|same attack
""",
}
