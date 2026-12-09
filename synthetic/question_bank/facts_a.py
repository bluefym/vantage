"""Authored concept sheets, part A. One line per concept:

    difficulty | term | one-sentence definition | short-answer keyword groups

Keyword groups are separated by ";" and synonyms within a group by "|". The first group is
required for a short answer to pass. Six concepts per difficulty per skill.
"""

FACTS = {
"javascript": """
1 | const | Declares a block-scoped variable whose binding cannot be reassigned. | reassign|rebind|change ; block|scope
1 | let | Declares a block-scoped variable that can be reassigned. | block|scope ; reassign|change|update
1 | strict equality (===) | Compares two values without type coercion, so both type and value must match. | type ; coercion|convert|conversion ; value
1 | array | An ordered, zero-indexed list of values that can grow or shrink. | ordered|order|index ; list|collection|values
1 | template literal | A backtick string that can embed expressions with ${} placeholders. | backtick ; embed|interpolat|placeholder|expression
1 | undefined | The value a declared variable holds before anything is assigned to it. | assigned|assignment|value ; declared|declare
2 | closure | A function that keeps access to variables from the scope where it was created. | scope|outer|enclosing ; variables|access|remember
2 | arrow function | A shorter function syntax that does not bind its own this. | this ; shorter|concise|syntax
2 | Promise | An object representing a value that will be available later, or the reason it failed. | later|future|eventual|asynchronous ; resolve|reject|fail
2 | destructuring | Syntax that unpacks values from arrays or properties from objects into variables. | unpack|extract ; array|object|properties
2 | spread operator | Three dots that expand an array or object into individual elements or properties. | expand|copy|spread ; array|object|elements
2 | event bubbling | An event fired on an element also propagates up through its ancestors. | propagat|up|parent|ancestor ; event
3 | event loop | Runs queued callbacks once the call stack is empty, enabling non-blocking code. | queue|callback|task ; call stack|stack ; non-blocking|asynchronous
3 | microtask queue | Holds promise callbacks, which run before the next macrotask such as a timer. | promise ; before|priority ; timer|macrotask|settimeout
3 | prototype chain | Objects inherit properties by looking up a chain of linked prototype objects. | inherit|lookup|delegat ; prototype
3 | hoisting | Declarations are processed before code runs, so var and functions can be used earlier. | declaration|declare ; before|top|earlier
3 | debounce | Delays a function until calls have stopped for a set interval. | delay|wait ; stop|pause|quiet|interval
3 | WeakMap | A map with object keys that does not prevent those keys from being garbage collected. | garbage|collect|memory ; key|object
""",
"react": """
1 | component | A reusable function that returns UI for a part of the page. | reusable|reuse ; ui|interface|render|markup
1 | props | Read-only inputs a parent passes to a child component. | parent|pass ; read-only|immutable|input
1 | state | Data owned by a component that triggers a re-render when it changes. | re-render|render|update ; change|data
1 | JSX | A syntax extension that lets you write HTML-like markup inside JavaScript. | html|markup ; javascript|syntax
1 | key prop | A stable identifier that helps React match list items between renders. | list|item ; stable|identif|unique
1 | event handler | A function passed to an element prop such as onClick to respond to user actions. | onclick|click|event ; function|respond
2 | useEffect | A hook that runs side effects after render, with dependencies controlling when it re-runs. | side effect|effect ; dependenc|re-run
2 | controlled input | A form field whose value is driven by React state and updated through onChange. | state ; onchange|change|value
2 | lifting state up | Moving shared state to the closest common parent so siblings stay in sync. | parent|common|ancestor ; share|sync|sibling
2 | conditional rendering | Showing different UI depending on a condition, often with && or a ternary. | condition|ternary|if ; show|render|display
2 | useRef | A hook that holds a mutable value or DOM node without causing re-renders. | mutable|dom|node|element ; re-render|render
2 | context | Passes data through the component tree without threading props through every level. | tree|level|nested ; props|prop drilling|without
3 | reconciliation | React compares the new element tree with the previous one to apply minimal DOM updates. | compare|diff ; dom|update|minimal
3 | useMemo | Caches a computed value between renders until its dependencies change. | cache|memoi|remember ; dependenc ; compute|calculation|expensive
3 | stale closure | A callback that still sees old state because it captured values from an earlier render. | old|stale|earlier|previous ; captur|closure|callback
3 | code splitting | Loading parts of the bundle on demand, for example with React.lazy. | lazy|on demand|load ; bundle|chunk|split
3 | error boundary | A component that catches render errors in its children and shows a fallback UI. | catch|error ; fallback|child|children
3 | strict mode | A development wrapper that double-invokes some functions to surface side-effect bugs. | development|dev ; double|twice ; side effect|bug|warning
""",
"node-express": """
1 | npm | The Node package manager that installs and tracks project dependencies. | package|dependenc ; install|manage
1 | package.json | The file listing a project's metadata, scripts and dependencies. | dependenc|metadata ; scripts|project
1 | Express route | A handler bound to an HTTP method and path, such as GET /users. | method|get|post|http ; path|url|endpoint
1 | req and res | Objects representing the incoming request and the outgoing response. | request|incoming ; response|outgoing|reply
1 | require / import | Loads a module so its exported values can be used in another file. | module|file ; export|load
1 | process.env | An object holding environment variables available to the running process. | environment|env ; variable|config|secret
2 | middleware | A function that runs between request and route handler and can call next(). | next ; request|handler|between|pipeline
2 | route parameter | A named segment in a path, such as :id, available on req.params. | params|segment|:id ; path|url
2 | status code | A three-digit number in the response telling the client the outcome, such as 404. | outcome|result|response ; 404|200|500|number|digit
2 | body parsing | Middleware such as express.json() that turns the request body into an object. | body|payload ; json|parse
2 | async error handling | Making sure rejected promises in handlers reach the error middleware. | reject|error|throw ; middleware|handler|next
2 | CORS | A browser rule controlling which other origins may call your API. | origin|domain ; browser|cross
3 | event loop blocking | Long synchronous work stalls all requests because Node runs JavaScript on one thread. | synchronous|cpu|long ; single thread|one thread|thread|stall|block
3 | streams | Process data in chunks as it arrives instead of loading it all into memory. | chunk|piece|incremental ; memory|large
3 | error-handling middleware | Middleware with four arguments (err, req, res, next) that formats errors centrally. | four|err ; central|format|handle
3 | connection pooling | Reusing a fixed set of database connections across requests. | reuse|shared|pool ; connection|database
3 | graceful shutdown | Stopping new requests and finishing in-flight ones before the process exits. | in-flight|finish|complete|drain ; exit|stop|signal|sigterm
3 | rate limiting | Capping how many requests a client can make in a time window. | cap|limit|throttle ; window|time|per minute
""",
"sql": """
1 | SELECT | Retrieves columns from one or more tables. | retrieve|read|query|fetch ; column|table
1 | WHERE | Filters rows to those that meet a condition. | filter ; condition|row
1 | primary key | A column or set of columns that uniquely identifies each row. | unique|uniquely ; identif|row
1 | ORDER BY | Sorts the result rows by one or more columns. | sort|order ; column|ascending|descending
1 | INSERT | Adds new rows to a table. | add|new ; row|record
1 | NULL | A marker for a missing or unknown value. | missing|unknown|absent|no value
2 | JOIN | Combines rows from two tables based on a related column. | combine|merge ; related|matching|key|column
2 | GROUP BY | Collects rows with the same values so aggregates can be computed per group. | group|same ; aggregate|count|sum|avg
2 | foreign key | A column that references the primary key of another table to enforce a relationship. | reference|refers ; another table|relationship|integrity
2 | LEFT JOIN | Returns every row from the left table, with NULLs where the right table has no match. | all|every ; left ; null|no match
2 | HAVING | Filters groups after aggregation, unlike WHERE which filters rows. | group|aggregat ; after|filter
2 | index | A data structure that speeds up lookups on a column at the cost of extra writes. | faster|speed|lookup|search ; write|storage|cost
3 | transaction | A group of statements that succeed or fail together as one unit. | together|all or nothing|atomic|unit ; commit|rollback|succeed|fail
3 | normalisation | Organising tables to reduce duplicated data and update anomalies. | duplicat|redundan ; anomal|consisten
3 | window function | Computes a value across related rows while keeping each row in the result, using OVER. | over ; row|partition|across
3 | query plan | The steps the database chooses to run a query, shown by EXPLAIN. | explain ; steps|plan|execution
3 | isolation level | Controls which changes from concurrent transactions a transaction can see. | concurrent|other transaction ; see|visible|read
3 | correlated subquery | A subquery that refers to the outer query and runs once per outer row. | outer ; per row|each row|once
""",
"rest-apis": """
1 | endpoint | A URL path where an API exposes a resource or action. | url|path ; resource|action
1 | GET | An HTTP method that reads a resource without changing it. | read|retrieve|fetch ; without changing|safe|no change
1 | POST | An HTTP method commonly used to create a new resource. | create|new ; resource
1 | JSON | A text format of key-value pairs and arrays used for most API payloads. | key|value|text|format ; payload|data
1 | 404 Not Found | The status returned when the requested resource does not exist. | not exist|missing|not found ; resource
1 | API | A defined interface that lets one program request data or actions from another. | interface ; program|software|system ; request|communicat
2 | idempotent | A request that has the same effect however many times it is repeated, like PUT or DELETE. | same effect|same result|repeat ; put|delete|multiple
2 | PATCH | Updates part of a resource instead of replacing all of it. | part|partial ; update|modify
2 | statelessness | Each request carries everything needed, so the server keeps no session between calls. | each request|self-contained|everything ; session|state|memory
2 | 401 vs 403 | 401 means not authenticated; 403 means authenticated but not allowed. | authenticat|login|identity ; allowed|permission|authoris|forbidden
2 | query parameters | Key-value pairs after ? in a URL, often for filtering or paging. | ? ; filter|paging|pagination|sort
2 | content negotiation | Using headers like Accept and Content-Type to agree on the payload format. | accept|content-type|header ; format|type
3 | pagination | Returning results in pages with a limit and offset or a cursor. | page|limit|offset|cursor ; result|large
3 | versioning | Keeping old clients working by exposing changes under a new version, such as /v2. | version|v2 ; compatib|old client|breaking
3 | rate limit headers | Response headers telling clients their remaining quota and when it resets. | remaining|quota|limit ; reset|retry
3 | HATEOAS | Responses include links to related actions so clients can navigate the API. | link|hypermedia ; navigate|related|discover
3 | ETag | A version tag that lets clients cache responses and make conditional requests. | cache|conditional ; version|tag|if-none-match
3 | 429 Too Many Requests | The status returned when a client exceeds a rate limit. | rate limit|too many|exceed ; retry|wait|limit
""",
"git": """
1 | commit | A saved snapshot of staged changes with a message. | snapshot|save|record ; change|message
1 | repository | A project folder whose full history is tracked by Git. | history|tracked ; project|folder
1 | git add | Stages changes so they will be included in the next commit. | stage|staging ; commit|next
1 | branch | A movable pointer to a line of commits for independent work. | pointer|line|independent ; commit|work
1 | git clone | Copies a remote repository, including its history, to your machine. | copy|download ; remote|repository
1 | git status | Shows which files are changed, staged or untracked. | changed|staged|untracked|modified ; file|show
2 | merge | Combines the history of another branch into the current one. | combine|integrate|join ; branch|history
2 | merge conflict | Happens when two branches change the same lines and Git cannot choose. | same line|same part|overlap ; choose|resolve|manual
2 | pull request | A request to review and merge changes from one branch into another. | review ; merge|branch
2 | .gitignore | A file listing paths Git should not track. | ignore|not track|exclude ; file|path
2 | git pull | Fetches remote changes and merges them into the current branch. | fetch ; merge|integrate|update
2 | HEAD | A reference to the commit you currently have checked out. | current|checked out ; commit|reference|pointer
3 | rebase | Replays your commits on top of another base to produce a linear history. | replay|reapply|move ; linear|base|top
3 | git revert | Creates a new commit that undoes an earlier one without rewriting history. | new commit|undo|inverse ; history|rewrite|safe
3 | interactive rebase | Lets you reorder, squash or edit commits before sharing them. | squash|reorder|edit ; commit
3 | detached HEAD | Checking out a commit directly, so new commits belong to no branch. | no branch|not on a branch ; commit|checkout
3 | git bisect | Binary-searches history to find the commit that introduced a bug. | binary|search|halve ; bug|commit|introduced
3 | reflog | A log of where HEAD has pointed, useful for recovering lost commits. | head|log ; recover|lost|restore
""",
"testing": """
1 | unit test | Checks one small piece of code, such as a function, in isolation. | small|single|function|unit ; isolation|alone|independent
1 | assertion | A statement in a test that checks an expected result. | expected|expect|check ; result|value
1 | test case | One scenario with inputs and an expected outcome. | scenario|input ; expected|outcome|result
1 | bug | A defect that makes software behave differently from what was intended. | defect|error|fault ; intended|expected|behav
1 | regression | A feature that used to work and broke after a change. | used to work|previously|broke ; change|update
1 | test suite | A collection of tests run together. | collection|group|set ; tests|together
2 | integration test | Checks that several components work together, such as an API and its database. | together|combined|several ; component|database|module
2 | mock | A stand-in object that imitates a real dependency in tests. | stand-in|fake|imitat|replace ; dependenc
2 | code coverage | The share of code lines or branches executed by tests. | share|percent|proportion ; lines|branches|executed
2 | test fixture | Fixed setup data or state that tests start from. | setup|known|fixed ; data|state
2 | arrange-act-assert | A test layout: set up, perform the action, then check results. | arrange|setup ; act|action ; assert|check
2 | end-to-end test | Exercises the whole system through its user interface or public entry points. | whole|full|entire ; system|user|interface
3 | test pyramid | Many fast unit tests, fewer integration tests, and few slow end-to-end tests. | many unit|unit ; fewer|few ; end-to-end|slow|integration
3 | flaky test | A test that passes and fails on the same code without changes. | pass and fail|intermittent|random|nondeterministic ; same code|without change
3 | test-driven development | Writing a failing test first, then the code to pass it, then refactoring. | test first|failing test|before ; refactor|pass
3 | property-based testing | Generating many inputs to check that a rule holds for all of them. | generat|random|many input ; property|rule|invariant
3 | contract testing | Verifying that a provider and consumer agree on an API's requests and responses. | provider|consumer ; agree|contract|api
3 | mutation testing | Making small code changes to see whether the tests catch them. | small change|mutat|alter ; catch|detect|fail
""",
"deployment-basics": """
1 | deployment | Releasing a version of an application to an environment where it runs. | release|ship|publish ; environment|server|production
1 | environment variable | A setting supplied outside the code, such as a database URL. | setting|config|value ; outside|external|not in code
1 | production | The live environment that real users access. | live|real users ; environment
1 | build | Turning source code into an artifact that can be run or served. | artifact|bundle|compile ; source|code
1 | domain name | A human-readable address that points to a server's IP address. | address|readable ; ip|server|points
1 | HTTPS | HTTP over TLS, which encrypts traffic between browser and server. | encrypt|secure|tls ; traffic|browser|server
2 | staging | A production-like environment for testing a release before it goes live. | production-like|copy|mirror ; before|testing
2 | rollback | Returning to the previous working version after a bad release. | previous|earlier|last good ; version|release
2 | health check | An endpoint or probe that reports whether a service is working. | endpoint|probe|check ; working|healthy|alive
2 | reverse proxy | A server in front of apps that routes requests and often handles TLS. | front|in front ; route|forward|tls
2 | static hosting | Serving pre-built files like HTML and JavaScript without a running app server. | static|pre-built|files ; without server|cdn|no server
2 | secrets management | Keeping keys and passwords out of code and injecting them at runtime. | secret|key|password ; out of code|inject|vault|runtime
3 | blue-green deployment | Running two identical environments and switching traffic to the new one at once. | two|identical|blue|green ; switch|traffic
3 | canary release | Sending a small share of traffic to a new version before rolling it out fully. | small|share|percentage|subset ; traffic|gradual|before
3 | zero-downtime deploy | Releasing without interrupting users, for example by draining old instances. | without interrupt|no downtime|available ; drain|gradual|rolling
3 | immutable artifact | Building once and promoting the same artifact through every environment. | same artifact|build once ; promote|every environment
3 | database migration in deploys | Applying backward-compatible schema changes before the code that needs them. | backward|compatible ; schema|migration ; before|order
3 | CDN | A network of edge servers that caches content close to users. | edge|cache ; close|near|latency|users
""",
"python": """
1 | list | An ordered, mutable sequence written with square brackets. | ordered|sequence ; mutable|change
1 | dictionary | A mapping of unique keys to values, written with braces. | key ; value|mapping
1 | tuple | An ordered, immutable sequence written with parentheses. | immutable|cannot change ; ordered|sequence
1 | indentation | Whitespace that defines code blocks in Python. | whitespace|spaces ; block
1 | for loop | Repeats a block once for each item in an iterable. | each|iterate|repeat ; item|iterable
1 | function | A named, reusable block of code defined with def. | def ; reusable|reuse|named
2 | list comprehension | A compact expression that builds a list from an iterable, optionally filtering. | compact|concise|expression ; build|create|list
2 | exception handling | Using try and except to respond to errors without crashing. | try ; except ; error|crash
2 | virtual environment | An isolated folder of packages for one project. | isolat|separate ; package|dependenc|project
2 | *args and **kwargs | Collect extra positional and keyword arguments into a tuple and a dict. | positional ; keyword ; extra|variable|any number
2 | with statement | Uses a context manager so resources like files are closed automatically. | context manager ; close|cleanup|release|resource
2 | f-string | A string prefixed with f that embeds expressions in braces. | embed|interpolat|expression ; brace|format
3 | generator | A function that yields values lazily, one at a time, keeping memory low. | yield ; lazy|one at a time|on demand ; memory
3 | decorator | A function that wraps another function to add behaviour, applied with @. | wrap ; @|add behaviour|modify
3 | GIL | A lock that lets only one thread run Python bytecode at a time in CPython. | lock|one thread|single thread ; bytecode|cpython|thread
3 | mutable default argument | A default list or dict is shared across calls because it is created once. | shared|once|same object ; default|call
3 | dunder method | Special methods like __init__ or __len__ that hook into built-in behaviour. | __init__|__len__|double underscore|special ; built-in|operator|behaviour
3 | shallow vs deep copy | A shallow copy shares nested objects; a deep copy duplicates them. | nested|inner ; share|reference ; duplicat|independent
""",
}
