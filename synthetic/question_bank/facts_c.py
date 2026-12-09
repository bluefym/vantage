"""Authored concept sheets, part C. Format as in facts_a.py."""

FACTS = {
"linear-algebra": """
1 | vector | An ordered list of numbers representing a point or direction. | ordered|list ; number|direction|point
1 | matrix | A rectangular grid of numbers with rows and columns. | grid|rectangular ; rows|columns
1 | scalar | A single number, used to scale a vector or matrix. | single|one ; number|scale
1 | vector addition | Adding vectors by adding matching components. | add ; component|element|matching
1 | transpose | Flipping a matrix so rows become columns. | flip|swap ; rows|columns
1 | identity matrix | A square matrix with ones on the diagonal that leaves vectors unchanged. | diagonal|ones ; unchanged|same
2 | dot product | Sums the products of matching components; it measures how aligned two vectors are. | sum|multiply|product ; aligned|angle|similar
2 | matrix multiplication | Combines rows of the first matrix with columns of the second. | row ; column ; combine|dot
2 | linear independence | No vector in a set can be written as a combination of the others. | combination|written as ; others|independent
2 | rank | The number of linearly independent rows or columns. | independent ; rows|columns|number
2 | inverse matrix | A matrix that multiplies with the original to give the identity. | identity ; multiply|undo|original
2 | norm | A measure of a vector's length. | length|size|magnitude ; vector
3 | eigenvector | A vector whose direction is unchanged by a matrix, only scaled by its eigenvalue. | direction|unchanged ; scaled|eigenvalue
3 | determinant | A scalar showing how a matrix scales volume; zero means it is not invertible. | volume|area|scale ; zero|invertible|singular
3 | singular value decomposition | Factorises a matrix into rotations and scaling, U Σ Vᵀ. | factor|decompos ; rotation|scaling|singular value
3 | orthogonal vectors | Vectors at right angles, with a dot product of zero. | right angle|perpendicular ; dot product|zero
3 | basis | A set of independent vectors that spans a space. | independent ; span|space
3 | projection | Mapping a vector onto a subspace, as in least squares. | onto|map ; subspace|least squares|line
""",
"probability": """
1 | probability | A number from 0 to 1 describing how likely an event is. | likely|chance ; 0|1|number
1 | event | An outcome or set of outcomes of an experiment. | outcome ; set|experiment
1 | sample space | The set of all possible outcomes. | all|every ; outcome|possible
1 | complement | The probability an event does not happen, 1 minus P(A). | not happen|not occur ; 1 minus|one minus
1 | independent events | Events where one happening does not change the other's probability. | not change|not affect ; other|probability
1 | expected value | The long-run average outcome weighted by probability. | average|mean|long-run ; weighted|probability
2 | conditional probability | The probability of A given that B has happened. | given ; happened|occurred|condition
2 | Bayes' theorem | Updates a probability using new evidence: P(A|B) = P(B|A)P(A)/P(B). | update|revise ; evidence|prior|posterior
2 | binomial distribution | Counts successes in a fixed number of independent yes-or-no trials. | success|count ; fixed|trials|independent
2 | variance | The expected squared deviation from the mean. | squared ; deviation|spread ; mean
2 | mutually exclusive | Events that cannot both happen at once. | cannot|not both ; same time|at once
2 | law of large numbers | Sample averages approach the expected value as trials increase. | average|mean ; approach|converge ; trials|more|large
3 | joint distribution | Describes the probabilities of two or more variables together. | together|joint ; variables|two or more
3 | Poisson distribution | Counts events in a fixed interval when they occur independently at a constant rate. | count|events ; interval|rate|constant
3 | covariance | How two variables vary together; its sign shows direction. | together|jointly ; sign|direction|vary
3 | prior and posterior | Beliefs before evidence (prior) and after updating on it (posterior). | before|prior ; after|posterior|update
3 | maximum likelihood | Choosing parameters that make the observed data most probable. | parameter ; observed data|data ; probable|likely|maximis
3 | memoryless property | Future waiting time does not depend on time already waited, as in the exponential distribution. | future|waited|already ; exponential|independent|depend
""",
"scikit-learn": """
1 | estimator | Any scikit-learn object that learns from data with fit. | fit ; learn|object|model
1 | fit | Trains a model on data. | train|learn ; data
1 | predict | Returns model outputs for new inputs. | output|prediction ; new|input
1 | train_test_split | Splits data into training and test sets. | split ; train|test
1 | transformer | An object with fit and transform that changes features, such as a scaler. | transform ; feature|scaler|change
1 | score | Returns a default performance metric for the model on given data. | performance|metric|accuracy ; data
2 | Pipeline | Chains preprocessing steps and a model so they fit and predict together. | chain|steps|sequence ; together|preprocess
2 | StandardScaler | Scales features to zero mean and unit variance. | zero mean|mean ; unit variance|variance|standard
2 | OneHotEncoder | Turns categorical values into binary indicator columns. | categor ; binary|indicator|dummy
2 | cross_val_score | Evaluates a model with k-fold cross-validation and returns each fold's score. | k-fold|cross-validation|fold ; score|evaluate
2 | random_state | A seed that makes random steps reproducible. | seed ; reproduc|same result
2 | predict_proba | Returns class probabilities rather than just labels. | probabilit ; class|label
3 | GridSearchCV | Searches hyperparameter combinations with cross-validation. | hyperparameter|parameter ; search|combination ; cross-validation
3 | ColumnTransformer | Applies different preprocessing to different column groups. | different ; column ; preprocess|transform
3 | GroupKFold | Cross-validation that keeps all rows of a group in the same fold. | group ; same fold|together|leak
3 | calibration | Making predicted probabilities match observed frequencies, as with CalibratedClassifierCV. | probabilit ; match|observed|frequenc
3 | feature importance | Estimates how much each feature contributes, for example by permutation. | contribut|importance ; permutation|feature
3 | fit on train only | Fitting preprocessing on the training set alone to avoid leakage. | training|train only ; leak
""",
"deep-learning-basics": """
1 | neural network | Layers of connected units that learn to map inputs to outputs. | layer ; connected|unit|neuron ; input|output
1 | neuron | A unit that computes a weighted sum plus bias and applies an activation. | weighted sum|weight ; activation|bias
1 | layer | A group of neurons that transforms its input together. | group ; neuron|transform
1 | epoch | One full pass over the training data. | one|full ; pass|training data
1 | activation function | A non-linear function, such as ReLU, applied to a neuron's output. | non-linear|nonlinear ; relu|sigmoid
1 | weights | The learned parameters that scale inputs between layers. | learned|parameter ; input|scale|connection
2 | backpropagation | Computing gradients of the loss layer by layer using the chain rule. | gradient ; chain rule|backward|layer
2 | loss function | Measures how far predictions are from the targets. | measure|how far|error ; prediction|target
2 | learning rate | The step size used when updating weights. | step|size ; update|weight
2 | batch size | How many examples are processed before each weight update. | examples|number ; update|before
2 | dropout | Randomly disabling units during training to reduce overfitting. | random|disable|drop ; overfit|regularis
2 | softmax | Turns scores into probabilities that sum to one. | probabilit ; sum to one|sum
3 | vanishing gradients | Gradients shrink through many layers, so early layers learn slowly. | shrink|small|vanish ; layer|deep|slow
3 | convolution | Slides a small filter over input to detect local patterns, as in images. | filter|kernel ; slide ; local|pattern|image
3 | batch normalisation | Normalises layer inputs per batch to stabilise and speed up training. | normalis ; batch ; stabil|speed
3 | transfer learning | Reusing a model trained on one task as the start for another. | reuse|pretrained ; another task|new task
3 | attention | Weights how much each input element should influence each output. | weight|influence ; element|token|input
3 | early stopping | Stopping training when validation loss stops improving. | stop ; validation ; improv
""",
"model-evaluation": """
1 | accuracy | The share of predictions that are correct. | share|percent|proportion ; correct
1 | confusion matrix | A table of predicted versus actual classes. | table ; predicted ; actual
1 | true positive | A positive case correctly predicted as positive. | positive ; correct
1 | false positive | A negative case wrongly predicted as positive. | negative ; wrong|incorrect ; positive
1 | baseline model | A simple reference model used to judge whether a model adds value. | simple|reference ; compare|judge
1 | validation set | Data used to tune a model before final testing. | tune|choose ; before|test
2 | precision | Of the predicted positives, the share that are truly positive. | predicted positive ; truly|correct|share
2 | recall | Of the actual positives, the share the model found. | actual positive ; found|caught|share
2 | F1 score | The harmonic mean of precision and recall. | harmonic ; precision ; recall
2 | ROC AUC | How well a model ranks positives above negatives across thresholds. | rank|ranking ; threshold ; positive|negative
2 | mean absolute error | The average absolute difference between predictions and actual values. | average|mean ; absolute ; difference|error
2 | overfitting check | Comparing training and validation scores to see if the gap is large. | training ; validation|test ; gap|difference
3 | calibration | Whether predicted probabilities match how often events actually happen. | probabilit ; match|actual|observed|frequenc
3 | Brier score | The mean squared difference between predicted probabilities and outcomes. | squared ; probabilit ; outcome
3 | precision-recall trade-off | Raising the threshold usually increases precision and lowers recall. | threshold ; precision ; recall
3 | stratified split | A split that keeps class proportions the same in each set. | proportion|balance ; class ; each set|same
3 | group-aware split | Keeping all rows from one entity in the same set to avoid leakage. | entity|group|student|user ; same set|leak
3 | macro averaging | Averaging a metric across classes equally, regardless of class size. | equal|equally ; class ; average
""",
"mlops-basics": """
1 | model artifact | The saved, trained model file used for serving. | saved|file ; trained|serving
1 | model versioning | Keeping numbered versions of models so you can compare or roll back. | version|numbered ; roll back|compare
1 | inference | Using a trained model to make predictions on new data. | prediction|predict ; new data|trained
1 | training pipeline | Scripted steps that prepare data and train a model repeatably. | script|steps ; repeat|reproduc
1 | model serving | Exposing a model through an API so other systems can request predictions. | api|endpoint ; prediction|request
1 | experiment tracking | Recording parameters, data and metrics for each training run. | record|log ; parameter|metric|run
2 | data drift | When input data in production shifts away from the training data. | shift|change ; production|training
2 | reproducibility | Being able to rerun training and get the same model from the same inputs. | rerun|again ; same ; seed|version
2 | feature store | A shared system that stores and serves features for training and inference. | shared|store ; training ; inference|serving
2 | model registry | A catalogue of models with versions, stages and metadata. | catalogue|registry ; version|stage|metadata
2 | batch vs online inference | Scoring many records on a schedule versus answering requests in real time. | batch|schedule ; real time|online|request
2 | fallback rule | A simple rule used when the model is unavailable. | simple|rule ; unavailable|fail|missing
3 | training-serving skew | Features computed differently in training and serving, causing errors. | differ|mismatch ; training ; serving
3 | shadow deployment | Running a new model alongside the old one without using its outputs. | alongside|parallel|shadow ; not used|without affecting
3 | monitoring model quality | Tracking prediction quality and inputs in production to catch decay. | track|monitor ; production ; decay|degrad|drift
3 | CI for models | Automatically testing data, code and model metrics on every change. | automat ; test ; change|commit|metric
3 | model card | A document describing a model's intended use, data, metrics and limits. | document ; intended use|limit|metric
3 | rollback | Reverting to a previous model version when a new one performs worse. | revert|previous ; version|worse
""",
"shell-scripting": """
1 | shebang | The first line, such as #!/bin/bash, that picks the interpreter. | first line|#! ; interpreter|bash
1 | echo | Prints text to standard output. | print|output ; text
1 | variable assignment | Setting NAME=value with no spaces around the equals sign. | no spaces|equals ; name|value
1 | $1 | The first argument passed to the script. | first ; argument|parameter
1 | chmod +x | Makes a script file executable. | executable|execute ; permission
1 | redirection | Sending output to a file with > or appending with >>. | > ; file|append|output
2 | exit status $? | Holds the exit code of the last command. | exit code|status ; last command
2 | if [ ] test | Runs commands based on a condition such as a file existing. | condition|test ; file|exist|compare
2 | for loop | Repeats commands for each word or file in a list. | each|repeat ; list|word|file
2 | command substitution | Captures a command's output with $(command). | $( ; output|capture
2 | quoting variables | Wrapping "$var" in quotes so spaces do not split it. | quote ; space|split|word
2 | functions | Named groups of commands defined in a script and called by name. | named|group ; call|reuse
3 | set -euo pipefail | Stops on errors, unset variables and failed pipeline stages. | error|exit ; unset ; pipe|pipefail
3 | trap | Runs cleanup code when the script exits or receives a signal. | cleanup ; exit|signal
3 | here document | Feeds a block of text into a command with <<EOF. | block|text ; <<|eof|stdin
3 | xargs | Builds command lines from standard input, often from find output. | standard input|stdin ; build|argument|command
3 | exit codes in pipelines | By default a pipeline returns the last command's status unless pipefail is set. | last command ; pipefail|status
3 | parameter expansion | Forms like ${var:-default} that transform or default values. | default|transform ; ${|expansion
""",
"docker": """
1 | container | A running, isolated instance of an image. | isolat|running ; image|instance
1 | image | A read-only template with an application and its dependencies. | template|read-only ; dependenc|application
1 | Dockerfile | A text file of instructions for building an image. | instruction|text file ; build|image
1 | docker run | Starts a new container from an image. | start|create ; container|image
1 | port mapping | Publishing a container port on the host with -p. | -p|publish ; host|port
1 | Docker Hub | A public registry for sharing images. | registry|public ; share|image
2 | volume | Persistent storage that outlives the container. | persist|storage ; outlive|survive|container
2 | layer caching | Reusing unchanged image layers so rebuilds are faster. | layer ; reuse|cache ; faster|rebuild
2 | docker compose | Defines and runs multi-container apps from a YAML file. | multi-container|multiple|services ; yaml|compose file
2 | environment variables in containers | Passing configuration into a container with -e or an env file. | -e|env file|environment ; configur|pass
2 | .dockerignore | Lists files to leave out of the build context. | leave out|exclude|ignore ; build context
2 | container network | A virtual network that lets containers reach each other by service name. | network ; service name|name|reach
3 | multi-stage build | Using one stage to build and copying only the results into a small final image. | stage ; copy|final|small
3 | non-root user | Running the container process as an unprivileged user to reduce risk. | unprivileged|non-root ; risk|security
3 | health check | A command Docker runs to decide whether a container is healthy. | command|probe ; healthy|status
3 | resource limits | Capping a container's memory and CPU. | memory|cpu ; cap|limit
3 | image tag vs digest | A tag can move to a new image; a digest identifies exact content. | tag ; digest|exact|immutable
3 | restart policy | Rules for whether Docker restarts a container after it exits. | restart ; exit|crash|policy
""",
"ci-cd": """
1 | continuous integration | Merging and testing code changes frequently and automatically. | merge|integrate ; test|automat|frequent
1 | pipeline | An automated sequence of build, test and deploy steps. | automat|sequence ; build|test|deploy
1 | build step | Compiling or packaging code into a runnable artifact. | compile|package ; artifact|runnable
1 | automated test | A test run by the pipeline without manual effort. | pipeline|automatic ; without manual|no manual
1 | trigger | An event, such as a push, that starts a pipeline. | event|push|commit ; start
1 | artifact | A file produced by a pipeline, such as a build or report. | file|output|produced ; build|report
2 | continuous delivery | Keeping every change ready to release, with a manual approval to deploy. | ready|releasable ; manual|approval
2 | continuous deployment | Automatically releasing every change that passes the pipeline. | automatic ; every change|release
2 | pipeline cache | Reusing dependencies between runs to speed up builds. | reuse|cache ; dependenc ; speed|faster
2 | secrets in CI | Storing credentials in the CI system's secret store, not in the repository. | secret store|vault ; not in repo|repository|credential
2 | branch protection | Requiring checks and reviews before merging into the main branch. | require|check|review ; merge|main
2 | matrix build | Running the same job across several versions or platforms. | several|multiple ; version|platform|same job
3 | deployment gate | A check, such as a passing test suite or approval, that must pass before release. | check|approval ; before|release|pass
3 | trunk-based development | Short-lived branches merged into main often. | short-lived|small ; main|trunk|often
3 | pipeline as code | Defining the pipeline in a versioned file in the repository. | file|yaml|code ; version|repository
3 | flaky pipeline | A pipeline that fails intermittently without code changes. | intermittent|random|sometimes ; without change|same code
3 | build reproducibility | Pinning versions so the same commit always produces the same artifact. | pin|lock ; same commit|same artifact|same result
3 | progressive delivery | Releasing gradually with canaries or feature flags and watching metrics. | gradual|canary|feature flag ; metric|watch
""",
"cloud-basics": """
1 | cloud computing | Renting computing resources over the internet on demand. | rent|on demand ; internet|resource
1 | region | A geographic area containing a provider's data centres. | geographic|location ; data centre
1 | virtual machine | An emulated computer running on shared physical hardware. | emulat|virtual ; hardware|physical|shared
1 | object storage | Storing files as objects in buckets, such as S3. | bucket|s3 ; object|file
1 | pay-as-you-go | Paying only for the resources you use. | pay ; use|consume|usage
1 | managed service | A service where the provider runs and maintains the infrastructure. | provider ; run|maintain|operate
2 | IaaS, PaaS, SaaS | Levels of service: infrastructure, platform and finished software. | infrastructure ; platform ; software
2 | availability zone | An isolated data centre within a region for fault tolerance. | isolated|separate ; fault|failure|tolerance
2 | autoscaling | Adding or removing capacity automatically based on load. | automat ; load|demand ; capacity|instances
2 | IAM | Controls who can do what to which cloud resources. | who|identity ; permission|access|resources
2 | load balancer | Spreads incoming traffic across several instances. | spread|distribut ; traffic|instance
2 | serverless | Running code without managing servers, billed per execution. | without managing|no server ; billed|execution|function
3 | shared responsibility model | The provider secures the cloud; the customer secures what they run in it. | provider ; customer ; secure|responsib
3 | VPC | A private, isolated network for your cloud resources. | private|isolated ; network
3 | egress costs | Charges for data leaving the provider's network. | data leaving|outbound|egress ; charge|cost
3 | high availability | Designing so a single failure does not take the service down. | single failure|failure ; down|available|redundan
3 | cost tagging | Labelling resources so spending can be tracked by team or project. | label|tag ; spend|cost ; team|project
3 | multi-region design | Running across regions to survive a regional outage or reduce latency. | region ; outage|latency
""",
"infrastructure-as-code": """
1 | infrastructure as code | Defining infrastructure in versioned files instead of manual setup. | file|code|define ; versioned|manual
1 | configuration file | A text file describing the desired resources and settings. | text|file ; resource|setting
1 | provider | A plugin that lets the tool manage a specific platform, such as AWS. | plugin ; platform|aws|cloud
1 | resource | An infrastructure object, such as a server or bucket, defined in code. | object|server|bucket ; defined|code
1 | apply | Making real infrastructure match the configuration. | match|create|change ; configuration|real
1 | version control for infrastructure | Storing infrastructure code in Git so changes are reviewed and tracked. | git|version control ; review|track
2 | declarative | Describing the desired end state and letting the tool work out the steps. | desired|end state ; tool|steps
2 | plan | A preview of the changes the tool will make before applying. | preview ; changes|before apply
2 | state file | A record of what the tool has created, used to calculate changes. | record ; created|track|calculate
2 | module | A reusable package of infrastructure code. | reusable|reuse ; package|group
2 | variables | Inputs that let the same code configure different environments. | input|parameter ; different|environment
2 | outputs | Values exported after apply, such as an IP address. | export|value ; after apply|ip
3 | configuration drift | When real infrastructure no longer matches the code. | no longer match|differ|mismatch ; real|code
3 | remote state locking | Storing state centrally and locking it so two applies cannot run at once. | lock ; central|remote ; two|concurrent|at once
3 | idempotent apply | Applying unchanged code makes no further changes. | no change|same ; again|repeat|unchanged
3 | immutable infrastructure | Replacing servers rather than modifying them in place. | replace|rebuild ; not modify|in place
3 | policy as code | Automated rules that check infrastructure changes before they are applied. | rule|policy ; check|automat ; before
3 | secrets in IaC | Keeping secrets out of code and state, using a secret manager. | secret manager|vault ; out of code|state
""",
"monitoring": """
1 | metric | A numeric measurement over time, such as CPU usage. | numeric|number|measure ; time
1 | log | A timestamped record of an event in a system. | record|timestamp ; event
1 | dashboard | A visual display of key metrics. | visual|display ; metric
1 | alert | A notification that a metric crossed a threshold. | notification|notify ; threshold
1 | uptime | The share of time a service is available. | available|availability ; time|share|percent
1 | health check | A regular probe confirming a service responds. | probe|check ; respond|alive
2 | latency | How long a request takes to complete. | how long|time|duration ; request
2 | error rate | The share of requests that fail. | share|percent ; fail|error
2 | percentile latency | Latency at, for example, p95: the time 95% of requests stay under. | p95|p99|percentile ; requests|under
2 | structured logging | Logs as key-value fields, such as JSON, that are easy to query. | json|key-value|field ; query|search
2 | alert fatigue | Too many noisy alerts cause important ones to be ignored. | too many|noisy ; ignored|miss
2 | trace | Follows a single request across services, with timing for each step. | request ; across services|service ; timing|span
3 | SLI | A service level indicator: the measured value, such as success rate. | indicator|measured ; success rate|latency|value
3 | SLO | A service level objective: the target for an SLI over a period. | objective|target ; period|window
3 | error budget | The allowed failure under an SLO, which guides release pace. | allowed|budget ; failure ; release|slo
3 | four golden signals | Latency, traffic, errors and saturation. | latency ; traffic ; errors ; saturation
3 | cardinality | The number of unique label values in metrics, which drives cost. | unique|distinct ; label ; cost|storage
3 | synthetic monitoring | Scripted probes that simulate user journeys to catch failures early. | simulate|scripted ; user journey|probe ; early|proactive
""",
"typescript": """
1 | type annotation | Declaring a variable's type, such as let n: number. | declare|annotation ; type
1 | interface | Describes the shape of an object's properties. | shape ; object|properties
1 | union type | A value that may be one of several types, written A | B. | one of|either|several ; type
1 | any | A type that turns off type checking for a value. | turn off|disable|no ; type check
1 | compile step | tsc checks types and outputs JavaScript. | tsc|compile ; javascript|check
1 | optional property | A property marked with ? that may be absent. | ? ; absent|missing|optional
2 | generics | Type parameters that let code work with many types safely. | type parameter|parameter ; many types|reuse|safe
2 | type narrowing | Refining a union to a specific type with checks like typeof. | typeof|check|guard ; union|specific|refine
2 | unknown | A safe alternative to any that must be narrowed before use. | narrow|check ; safe|any
2 | readonly | Prevents a property from being reassigned. | reassign|change|modify ; property
2 | type alias | Names a type with the type keyword. | name ; type keyword|alias
2 | strict mode | Compiler settings, such as strictNullChecks, that catch more errors. | strictnullchecks|compiler|settings ; error|catch
3 | discriminated union | A union whose members share a literal tag field used for narrowing. | tag|literal|kind ; narrow|union
3 | mapped type | Builds a new type by transforming each property of another type. | each property|property ; transform|new type
3 | utility types | Built-in helpers like Partial, Pick and Omit. | partial|pick|omit ; built-in|helper
3 | declaration file | A .d.ts file that describes types for JavaScript code. | .d.ts|d.ts ; describe|types|javascript
3 | structural typing | Compatibility is based on shape, not on declared names. | shape|structure ; name|nominal
3 | never | The type of values that never occur, used for exhaustive checks. | never occur|impossible ; exhaustive
""",
"java": """
1 | class | A blueprint that defines fields and methods for objects. | blueprint|template ; fields|methods|object
1 | object | An instance of a class. | instance ; class
1 | main method | The entry point: public static void main(String[] args). | entry point|start ; static|main
1 | JVM | The Java Virtual Machine that runs compiled bytecode. | virtual machine ; bytecode|runs
1 | primitive types | Basic value types such as int, double and boolean. | int|double|boolean ; basic|value
1 | String | An immutable sequence of characters. | immutable ; character|text
2 | inheritance | A class extending another to reuse and specialise its behaviour. | extend ; reuse|specialis|parent
2 | interface | A contract of methods a class promises to implement. | contract ; implement|method
2 | exception | An object representing an error, handled with try and catch. | error ; try|catch
2 | ArrayList | A resizable list backed by an array. | resizable|grow ; list|array
2 | access modifiers | public, private and protected control where members are visible. | public|private|protected ; visible|access
2 | constructor | A special method that initialises a new object. | initialis|create|new ; object|method
3 | garbage collection | The JVM automatically frees memory for unreachable objects. | automatic|free ; memory ; unreachable|unused
3 | checked exception | An exception the compiler forces you to handle or declare. | compiler|compile ; handle|declare|throws
3 | equals and hashCode | Must be overridden together so equal objects hash the same in collections. | together|both ; equal|hash|collection
3 | streams API | Processes collections with chained operations like map and filter. | map|filter ; chain|collection
3 | generics type erasure | Generic types are removed at runtime after compile-time checks. | runtime|removed|erased ; compile
3 | synchronized | Ensures only one thread runs a block or method at a time. | one thread|thread ; lock|at a time
""",
"go": """
1 | package main | The package that builds an executable program with a main function. | executable|program ; main
1 | := | Short variable declaration with type inference. | declar ; infer|type
1 | slice | A flexible view onto an array that can grow with append. | view|array ; grow|append|flexible
1 | map | A built-in hash table of keys to values. | key|value ; hash|table
1 | struct | A collection of named fields. | field|named ; collection|group
1 | gofmt | The standard tool that formats Go code. | format ; standard|tool
2 | error values | Functions return an error as a value to be checked. | return|value ; check|error
2 | goroutine | A lightweight concurrent function started with go. | lightweight|concurrent ; go|start
2 | channel | A typed conduit for goroutines to send and receive values. | send|receive ; goroutine|conduit
2 | interface | A set of methods; types satisfy it implicitly. | method ; implicit|implicitly|satisfy
2 | defer | Schedules a call to run when the surrounding function returns. | schedule|later ; return|end|function
2 | pointer | Holds the address of a value so functions can modify it. | address ; modify|reference
3 | select statement | Waits on several channel operations and runs whichever is ready. | several|multiple|wait ; channel|ready
3 | context.Context | Carries deadlines and cancellation across API boundaries. | deadline|timeout ; cancel
3 | data race | Two goroutines access the same memory concurrently with at least one write. | same memory|concurrent ; write|goroutine
3 | sync.WaitGroup | Waits for a group of goroutines to finish. | wait ; goroutine|finish
3 | error wrapping | Adding context to an error with %w so callers can unwrap it. | %w|wrap ; context|unwrap
3 | modules | go.mod files that declare a module path and pinned dependency versions. | go.mod ; dependenc|version
""",
"mongodb": """
1 | document | A JSON-like record stored in MongoDB. | json|bson ; record
1 | collection | A group of documents, similar to a table. | group ; document|table
1 | _id | The unique identifier field every document has. | unique|identifier ; document|field
1 | find | Queries documents that match a filter. | query|search ; filter|match
1 | insertOne | Adds a single document to a collection. | add|insert ; single|one|document
1 | BSON | The binary JSON-like format MongoDB stores data in. | binary ; json|format
2 | index | Speeds up queries on a field at the cost of extra writes and storage. | speed|faster ; write|storage|cost
2 | embedding vs referencing | Nesting related data in one document versus linking by id. | nest|embed ; link|reference|id
2 | aggregation pipeline | A sequence of stages like $match and $group that transform documents. | stage|$match|$group ; sequence|transform
2 | projection | Choosing which fields a query returns. | field ; return|include|exclude
2 | schema validation | Rules that enforce document structure on a collection. | rule|enforce ; structure|shape
2 | update operators | Operators like $set and $inc that modify fields in place. | $set|$inc ; modify|update
3 | replica set | A group of servers with one primary and secondaries for redundancy. | primary ; secondar|redundan|failover
3 | sharding | Splitting data across servers by a shard key to scale horizontally. | split|partition ; shard key|key ; scale|horizontal
3 | write concern | How many members must acknowledge a write before it succeeds. | acknowledge ; member|write
3 | compound index order | Field order in a compound index determines which queries it can serve. | order ; field|query|prefix
3 | multi-document transaction | Groups several writes so they commit or roll back together. | commit|roll back|together ; several|multiple
3 | unbounded array growth | Arrays that grow forever can exceed document size limits and slow updates. | grow|unbounded ; size limit|16mb|slow
""",
"kubernetes": """
1 | pod | The smallest deployable unit, one or more containers sharing a network. | smallest|unit ; container
1 | node | A machine that runs pods. | machine|server|vm ; pod
1 | cluster | A set of nodes managed by a control plane. | node ; control plane|managed
1 | kubectl | The command-line tool for talking to a cluster. | command-line|cli|tool ; cluster
1 | namespace | A way to group and isolate resources within a cluster. | group|isolat ; resource
1 | YAML manifest | A file declaring the desired Kubernetes objects. | file|yaml ; desired|declare|object
2 | Deployment | Manages replicas of a pod and rolls out updates. | replica ; roll|update
2 | Service | A stable address that load-balances to matching pods. | stable|address ; load-balanc|pods
2 | ConfigMap | Stores non-secret configuration for pods. | configuration|config ; non-secret|not secret
2 | Secret | Stores sensitive values such as passwords for pods. | sensitive|password|credential ; pod
2 | liveness probe | A check that restarts a container when it stops responding. | restart ; respond|health|check
2 | readiness probe | A check that keeps traffic away until a container is ready. | traffic ; ready
3 | Horizontal Pod Autoscaler | Changes the number of replicas based on metrics like CPU. | replica|number ; cpu|metric
3 | resource requests and limits | Requests reserve CPU and memory; limits cap them. | request|reserve ; limit|cap ; cpu|memory
3 | Ingress | Routes external HTTP traffic to Services by host and path. | external|http ; route ; host|path
3 | rolling update | Replacing pods gradually so the app stays available. | gradual ; available|replace
3 | StatefulSet | Runs pods with stable identities and storage, for databases. | stable|identity ; storage|database
3 | control loop | Controllers keep comparing actual state to desired state and correct it. | desired ; actual|current ; reconcil|correct
""",
"django": """
1 | project vs app | A project is the whole site; apps are reusable parts within it. | project|site ; app|reusable|component
1 | model | A Python class that maps to a database table. | class ; database|table
1 | view | A function or class that takes a request and returns a response. | request ; response
1 | URLconf | Maps URL patterns to views. | url|path ; map|view
1 | template | HTML with placeholders that Django fills with data. | html ; placeholder|data|variable
1 | admin site | A built-in interface for managing model data. | built-in|interface ; manage|model
2 | migrations | Files that apply model changes to the database schema. | schema ; model change|change|apply
2 | ORM | Lets you query the database with Python instead of SQL. | python ; sql|query|database
2 | QuerySet | A lazy collection of database results that can be filtered and chained. | lazy ; filter|chain|result
2 | forms | Classes that render inputs and validate submitted data. | validate ; input|submit|render
2 | settings.py | The module holding a project's configuration. | configuration|config ; project|module
2 | CSRF token | A hidden value that protects forms from cross-site request forgery. | cross-site|forgery|csrf ; form|protect
3 | select_related | Fetches related objects with a join to avoid extra queries. | join ; related ; extra queries|n+1
3 | N+1 query problem | One query for a list plus one more for each item's related data. | one per item|each|extra ; query
3 | middleware | Hooks that process every request and response globally. | request ; response ; global|every
3 | signals | Let code react when events like save happen on models. | react|notify ; save|event
3 | class-based views | Views written as classes with reusable behaviour through inheritance. | class ; inherit|reuse|mixin
3 | DEBUG in production | DEBUG must be off in production because it exposes internal details. | off|false ; expose|internal|detail
""",
"tableau": """
1 | worksheet | A single view where you build one chart. | single|one ; chart|view
1 | dashboard | A layout combining several worksheets. | combine|several ; worksheet|view
1 | dimension | A categorical field such as region or product. | categor ; field
1 | measure | A numeric field that can be aggregated, such as sales. | numeric|number ; aggregat
1 | data source | The connection to the data Tableau reads. | connection ; data
1 | filter | Limits which data appears in a view. | limit|restrict ; data|view
2 | calculated field | A new field defined by a formula. | formula|calculat ; new field
2 | aggregation | Summarising a measure, for example with SUM or AVG. | sum|avg|summaris ; measure
2 | extract vs live connection | An extract is a snapshot; a live connection queries the source each time. | snapshot|extract ; live|each time|query
2 | parameter | A user-controlled value that can drive calculations or filters. | user|control ; value|input
2 | blending | Combining data from two sources on a shared field in a view. | two sources|combine ; shared field|link
2 | story | A sequence of sheets that walks through findings. | sequence ; sheet|finding|narrative
3 | level of detail expression | Computes values at a chosen granularity with FIXED, INCLUDE or EXCLUDE. | fixed|include|exclude ; granularity|level
3 | context filter | A filter applied first, so other filters work on its results. | first|before ; other filters|depend
3 | table calculation | A calculation on the values already in the view, like running total. | running total|in the view ; calculation|table
3 | dashboard actions | Interactions where clicking one view filters or highlights others. | click|interact ; filter|highlight
3 | performance recording | A tool that shows which queries and renders are slow. | slow|performance ; record|query|render
3 | row-level security | Restricting which rows each user can see. | row ; user|restrict|see
""",
}
