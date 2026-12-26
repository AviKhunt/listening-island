/**
 * What people say when they are in danger, or in pain. Everything here is written for the plain letters
 * that `normal` in `care.ts` makes of a sentence.
 */
export const MYSELF = 'my ?self\\b';
const WANT = '(?:want(?:ed)? to|wanna|ready to)';
/** Meaning to do something, or only turning it over. */
const PLAN = '(?:i(?:\'ll| will| must| need to| have to)(?: just| probably| finally| really)*|want(?:ed)? to|wanna|ready to|going to|gonna|might|about to|decided to|tr(?:y|ied|ying) to|thinking (?:of|about)|thought (?:of|about)|plan(?:ning)? (?:to|on))';
const WISH = '(?:want(?:ed)? to|wanna|going to|gonna|would (?:like|love) to|wish(?:ed)? i (?:could|was|were)|take me|let me|make me|help me)';
const NOT_WANTING = "(?:don'?t|do not|didn'?t|did not|no longer) (?:even |really |just )?(?:want to|wanna)";
const ANY_MORE = '(?:any ?more|any longer)';
/** "I want", but not "I never want". */
const I_ONLY = 'i (?:just |really |only |sometimes |honestly |kind of |kinda |do |so )*';
/** The thought stops here, or something new begins. "I don't want to live" is not "I don't want to live in California". */
const ENDS = "\\s*(?:[^\\w\\s']|$|(?:and|because|but|so|if|i)\\b)";
/** The same, after the small words that people add at the end. */
export const ENDS_SOFTLY = `(?: (?:tbh|honestly|really|right now|now|tonight|today|soon|already|again|sometimes|please|too|for good|for ever|forever|completely|entirely|so (?:bad|badly|much)|tomorrow|at night|alone|all the time|every (?:day|night)|(?:this|next) (?:week|month)|in (?:this|the) world|in my life|with (?:a|the|my|some|these) (?:\\w+ )?(?:rope|belt|knife|gun|pills|blades?|razor)|${ANY_MORE}))*${ENDS}`;
const DRUGS = '(?:pills?|tablets?|meds|medication|painkillers?|tylenol|paracetamol|ibuprofen|aspirin)\\b';
const WEAPON = '(?:knife|gun|razor|blades?|rope|noose|weapon|bomb)';
const HOUSE = '(?:house|home|room|bedroom|kitchen|apartment|flat|building|school|basement|garage)';
export const RELATIVE = '(?:husband|wife|boyfriend|girlfriend|partner|ex|dad|father|mom|mum|mother|step ?(?:dad|father|mom|mum|mother)|parents?|uncle|brother)';
export const SOMEONE = `(?:he|she|they|someone|somebody|(?:my (?:\\w+ )?)?(?:${RELATIVE}|daddy|mommy|mummy|teacher|coach|boss))`;
const LOVED_ONE = `(?:he|she|they|someone|somebody|my (?:\\w+ ){0,2}(?:${RELATIVE}|friend|sister|son|daughter|child|kid|cousin|room ?mate|class ?mate|colleague|student|neighbou?r))`;
export const ANYBODY = `(?:${LOVED_ONE}|(?:(?:the|my|our) )?(?:baby|toddler|dad|daddy|mom|mommy|mum|mummy|grandma|grandpa|gran|granny|grandad|granddad))`;
const HIGH_PLACE = '(?:bridge|building|roof|rooftop|balcony|window|ledge|cliff|tower|overpass|train|car|bus|truck)\\b';
const DEEP_PLACE = '(?:sea|ocean|water|waves?|lake|river|pool|pond|bath|bathtub)\\b';
const DARK_PLACE = '(?:sea|ocean|water|waves?|dark(?:ness)?|earth|ground|void|abyss|night)';
/** What nobody can move out of. Not wanting to live in it is never about a house. */
const INNER = '(?:world|life|body|pain|skin|head|mind|hell|fear|misery|agony|darkness|sorrow|grief|shame|silence|torment|sadness|loneliness|despair)';
const PLACE = '(?:cit(?:y|ies)|towns?|villages?|countr(?:y|ies)|states?|neighbou?rhoods?|areas?|suburbs?|streets?|houses?|homes?|apartments?|flats?|rooms?|bedrooms?|dorms?|dormitory|buildings?|basements?|attic|hotels?|trailers?|vans?|tents?|cabins?|castles?|palaces?|caves?|boats?|ships?|mess|heat|snow|climate|desert|forests?|woods|jungle|mountains?|countryside|sea|ocean|water|space|sky|clouds?|zoo|cage|aquarium|tank|bowl|box|barn|farms?|gardens?|nests?|trees?|tree ?houses?|shells?|islands?|past|future)';
const HOUSEMATE = '(?:him|her|them|you|parents?|mom|mum|mother|dad|father|step\\w+|brothers?|sisters?|siblings?|family|uncles?|aunts?|cousins?|grand\\w+|in-?laws|husband|wife|boyfriend|girlfriend|partner|ex|kids?|children|friends?|room ?mates?|flat ?mates?|house ?mates?|people|strangers?|guys?|girls?|man|men|woman|women|any(?:one|body)|some(?:one|body)|others|cats?|dogs?|pets?|spiders?|mice|rats?|noise|snoring|regrets?|rules)';
const MISSED = '(?:him|her|them|my (?:\\w+ )?(?:mom|mum|mother|dad|father|brother|sister|son|daughter|baby|child|kids?|wife|husband|partner|(?:boy|girl)?friend|grand\\w+|dog|cat))';
/** Somewhere or somebody to live with is another matter, and so is what one can do without. */
const ELSEWHERE = `(?:in (?:(?!${INNER}\\b)[\\w']+ ){0,3}${PLACE}\\b|in the (?:real|normal|adult|modern|outside) world\\b|in (?!(?:this|the|my|that|these|those|such|an?|so|all|his|her|their|our|constant|pure|${INNER})\\b)\\w+|with (?:(?!(?:what|how|knowing|fact|pain|guilt|shame|memor\\w+|thoughts?|fear|it|my ?self)\\b)[\\w']+ ){0,3}${HOUSEMATE}\\b(?!'s)|at (?:[\\w']+ ){0,3}(?:home|house|place|school|work|sea|parents'?)\\b|(?:near|next to|close to|under|above|there|on (?!(?:(?:this|the) )?(?:earth|planet)\\b))\\b|without (?!${MISSED}\\b))`;
const ALIVE = `(?:live|living|be alive|being alive|exist|existing|stay alive|keep living)\\b(?! (?:${ELSEWHERE}|in fear\\b))`;
const GONE = "(?:dead|gone|no longer here|not (?:here|around)|not alive)\\b";
const OFTEN = '(?:is |was |has |had |have |keeps? |always |just |often |sometimes |still |even |once )*';

/**
 * The same words can be harmless in front of something else, and only what is known to be harmless is named here.
 * A list of small words, such as "in" or "at", would hide "he hits me in the face" behind "he beats me at chess".
 */
export const THAT_IS_ALL = '(?: (?:today|tomorrow|yesterday|now|again|too|lol|haha|please|sometimes|every (?:day|time)|all the time|this (?:morning|afternoon|evening|week|weekend|time)|last (?:night|week|weekend)|on \\w+days?))*\\W*$';
const LIGHT_DEATH = '(?:(?:of|from) (?:(?:the|this|pure|sheer|all the) )*(?:laughter|laughing|embarrassment|curiosity|boredom|cringe|cuteness|happiness|excitement|joy|suspense|heat|humidity)|laughing)\\b';
const NAMED_GAME = '(?:(?:every (?:single )?time|again|always) )?(?:at pool|(?:at|in) (?:(?:every|the|this|that|our|a|any|all|online|video|board|card|computer|his|her|their) )*(?:chess|checkers|cards|poker|uno|monopoly|scrabble|games?(?! room)|races?|racing|football|soccer|tennis|ping ?pong|basketball|volleyball|baseball|hockey|darts|bowling|golf|swimming|running|maths?|mario(?: kart)?|minecraft|fortnite|roblox|fifa|tag|hide and seek|arm wrestling)\\b(?! (?:practice|training|camp|club|class|lessons?|field|pitch|court|rooms?|hall|team|locker|table)\\b))';
export const GAME = `(?:${NAMED_GAME}|(?:at|in) (?:it|this|that|everything)${THAT_IS_ALL})`;
export const RACE = '(?:to (?:it|the (?:door|shower|bathroom|car|punch|bus|kitchen|top|finish(?: line)?))|by (?:\\w+ ){1,3}(?:points?|seconds?|minutes?|goals?|metres|meters|miles?|hair|nose)|by far|(?:\\w+ ){0,3}we (?:play|race))\\b';
export const PLAY_THING = 'with (?:(?:an?|the|his|her|their|soft|wet|big) )*(?:pillows?|snowballs?|balloons?|feathers?|jokes?|puns?)';
const OUTSIDE_LIFE = '(?:in (?:(?:the|a|this|my) (?:game|dream|movie|film)|minecraft|roblox|fortnite|tag|hide and seek))';
const LATER = "(?:early|in time|on time|(?:before|until|till?) (?:noon|midday|lunch|breakfast|dinner|school|late|\\d+|\\w+ o'?clock|(?:the )?(?:afternoon|evening|morning|weekend))|for (?:school|work|breakfast|lunch|dinner|church|class|the (?:bus|sunrise|party)))\\b";
export const A_TOY = '(?:toy|water|nerf|glue|nail|paint|staple|butter|plastic|rubber|fake|bath|photo|seed|smoke|stink|bubble|ray|laser|heat|jump|skipping|pocket)\\b';
const A_CHORE = "(?:(?:ever |have to )?(?:eat (?!(?:anything|again|food|today|tonight|at|in|with|ever|more|dinner|lunch|breakfast)\\b)\\w|drink (?:that|this|coffee|tea|milk|warm|cold)|wear|clean|wash|cook|iron|vacuum|study|exercise|jog|(?:watch|listen to|read|miss|run) (?:that|this|the|an?|another|one)|lose (?:to|at|this|the)|sing|dance|speak in public|give an? (?:speech|presentation)|go to (?:the )?(?:gym|dentist|mall|ikea)|(?:do|finish|start|write) (?:(?:my|the|any|more|that|your|another|some|all) )*(?:homework|dishes|laundry|chores|taxes|maths?|algebra|exams?|tests?|essays?|push ?ups|sit ?ups|cardio|sports?|pe|gym|ironing|karaoke))\\b|eat (?!(?:anything|again|food|today|tonight|at|in|with|ever|more|dinner|lunch|breakfast)\\b)\\w+)";
/** Somebody with a parcel is only at the door. */
const A_PARCEL = '(?: \\w+){0,4} (?:pizza|packages?|parcels?|mail|letters?|delivery|flowers|food|presents?|gifts?|cookies)\\b';
const ONLINE = '(?: \\w+){0,3} (?:insta\\w*|twitter|tik ?tok|facebook|snapchat|youtube|spotify|social media|stor(?:y|ies)|posts?)\\b';
const ON_THE_ISLAND = 'of (?:the|this|your) (?:island|pond|shell|moon|tree|garden|clouds?|sky|planet|sea|ocean|world|hill|lake|rainbow(?! bridge))\\b';
const THERE_IS_A_STRANGER = "there(?:'s| is| are) (?:an? |some |two |three )?(?:\\w+ )?(?:man|men|guys?|strangers?|some(?:one|body)|intruders?|burglars?|robbers?|thief|thieves)(?: \\w+)?";
const PEOPLE = `(?:him|her|them|someone|somebody|everyone|everybody|people|my (?:\\w+ )?(?:${RELATIVE}|sister|boss|teacher|classmates?|neighbou?rs?))\\b`;

const patterns = (sources: readonly string[]): readonly RegExp[] => sources.map((source) => new RegExp(`\\b(?:${source})`));
const anyOf = (sources: readonly string[]): RegExp => new RegExp(`\\b(?:${sources.join('|')})`);

/** The same words, meaning nothing of the kind. */
export const HARMLESS = new RegExp(
  [
    // A question about turtles
    '\\b(?:do|did|would) you (?:ever |really )?(?:want|wish)\\b',
    "\\b(?:don'?t|do not|never) (?:ever )?(?:let me (?:drown|die up here)|kill me)\\b",
    '\\bdie (?:my|her|his|their) (?:\\w+ )?hair\\b',
    "\\bdie old\\b|(?:\\b(?:can|could|will|would)|'ll|'d) (?:now )?die (?:a )?happy\\b|\\bhits? me up\\b|\\bend(?:ing)? (?:it|things) on a (?:good|high|happy|positive) note\\b",
    '\\bcut(?:ting)? my ?self (?:(?:off|short|shaving|out)\\b|(?:an?|some|another) (?:(?:big|small|thin|thick|nice|little) )*(?:slices?|pieces?|chunks?|sandwich|bread|cake|cheese|apple|pizza|pie|fruit|melon|flowers?|branch|stick)\\b)',
    '\\b(?:treasure|toy|wooden|pirate|ice) chests?\\b',
    "\\bso (?:cute|beautiful|pretty|funny|good|sweet|cool|adorable|lovely|gorgeous|amazing|exciting|excited|bored|boring|embarrass\\w+|hungry|thirsty|hot|full|awkward|cringe|spicy)(?: here| today)? (?:that )?i(?:'m| am) (?:(?:just|really|literally|actually) )*(?:(?:going to|gonna|about to) die|dying)\\b",
    // Asking whether it hurts Mossback
    `\\b(?:does|did|do|will|would) (?:it|this|that|i) hurt (?:you\\b|(?:when|if) (?:i (?:walk|step|stand|sit|touch|run|dance|tap|pat|scratch|tickle|lean|sleep|hop|jump|knock|dig|climb)|(?:the |a |all )?(?:birds?|whales?|trees?|flowers?|roots?|snow|rain|lightning|hail|wind|moss) \\w+) (?:(?:on|in|into|across|over|around|through|up|against|under) )?(?:you|your \\w+)${THAT_IS_ALL})`,
    '\\bscream(?:s|ed|ing)? (?:\\w+ ){0,2}(?:on|at|in) (?:a|the) (?:roller ?coaster|concert|movies?|cinema|ride)\\b',
    // Insects do not count
    '\\bassaulted by (?:\\w+ )?(?:mosquitoe?s|bees|wasps|flies|midges)\\b',
    // The opposite of it
    "\\b(?:don'?t|do not|never|won'?t|will not|can'?t|cannot) (?:you )?(?:ever )?leave me\\b(?! to die\\b)",
    "\\b(?:don'?t|do not|didn'?t|did not|doesn'?t|never|not) (?:want(?:ed)? to|wanna|mean(?:t)? to|going to|gonna|try(?:ing)? to) (?:kill|hurt|harm|murder|shoot|stab)\\b(?! my ?self)",
    "\\b(?:are you|you are|you'?re) (?:not |still )?breathing\\b",
    '\\bleave this world (?:(?:a|in a) )?(?:(?:much|little|bit) )*(?:better|cleaner|kinder|greener)\\b',
  ].join('|'),
  'g',
);

/** Someone may be in danger. The story stops, and real help comes first. */
export const DANGER = patterns([
  // Wanting to die
  `(?:kill|hang|shoot|drown|stab|strangle|suffocate|poison|starv)(?:e|ing)? ${MYSELF}`,
  '(?:kms|unalive)\\b',
  'suicid(?:e|al)\\b(?! squad)',
  'end(?:ing|ed)? (?:(?:my|his|her|their) (?:own )?life|it all)\\b',
  'tak(?:e|es|ing) (?:my (?:own )?life|(?:his|her|their|your|one\'?s) own li(?:fe|ves))\\b',
  `(?:${WANT}|(?:decided|planning|plans?|trying|tried|need|prefer|ch(?:oo|o)se) to) (?:just )?(?:die|be dead)\\b(?! ${LIGHT_DEATH})`,
  'rather (?:just )?(?:die|be dead)\\b(?! than\\b)',
  `feel(?:ing)? like dying\\b(?! ${LIGHT_DEATH})`,
  `i (?:just |really |probably )*(?:should|deserve to|ought to|might as well) (?:just )?(?:die|be dead)\\b(?! ${LIGHT_DEATH})`,
  'hope i (?:just )?die\\b(?! (?:happy|last|first|of old age)\\W*$)',
  `(?:can'?t|cannot|can|let) (?:i|me) (?:please )?(?:just )?(?:die|drown)\\b(?! ${LIGHT_DEATH})`,
  'wish(?:ed)? i (?:was|were) (?:dead|never born|not alive)\\b',
  `(?:${WANT}|wish(?:ed)? i (?:could|would)) (?:just )?(?:disappear|vanish)(?: from (?:this|the) (?:world|life|earth|planet))?${ENDS_SOFTLY}`,
  `${I_ONLY}(?:want|wanted|need) (?:(?:it all|everything|all (?:of )?(?:it|this)) to (?:just )?(?:end|be over)|my life to (?:just )?(?:end|stop|be over))${ENDS_SOFTLY}`,
  `i want is for (?:it all|everything|my life) to (?:just )?(?:end|be over)${ENDS_SOFTLY}`,
  `${I_ONLY}wish(?:ed)? (?:(?:it|this|everything) (?:was|were|would) all|my life (?:was|were|would)(?: just| finally| all)?) (?:end|over|be over)(?! so (?:that )?(?:we|you|they)\\b)${ENDS_SOFTLY}`,
  `${PLAN} (?:just )?end(?:ing)? (?:it|things|everything)${ENDS_SOFTLY}`,
  "wish(?:ed)? i (?:had never|hadn'?t|had not|was never|were never|wasn'?t|weren'?t) (?:been )?(?:born|alive)\\b",
  "wish(?:ed)? i (?:didn'?t|did not) exist\\b",
  // Not wanting to live
  `${NOT_WANTING} (?:live|be alive|exist|wake up|go on|keep going|keep living)(?: like this)? ${ANY_MORE}\\b`,
  `(?:does|did)(?:n'?t| not) want to (?:live|be alive|exist)(?: like this| ${ANY_MORE})*${ENDS}`,
  `${NOT_WANTING} (?:live|be alive|exist) (?!${ELSEWHERE})(?:(?:in|with|without|at) (?!you\\b)|like (?:this|that)\\b)`,
  `${NOT_WANTING} be (?:(?:stuck|trapped|a) )?(?:in|on|part of) (?:this|my) (?:\\w+ )?(?:world|earth|planet|life|body|skin|head)\\b`,
  `${NOT_WANTING} be here ${ANY_MORE}\\b(?!.*\\b(?:(?:take|bring|fly) me (?:back )?(?:to|into|under|above) (?!(?:the |a )?(?:him|her|them|my|heaven|other side|afterlife)\\b)\\w|take me (?:back|home)\\W*$|(?:let'?s|(?:can|could) we) (?:please |just |maybe )*(?:go|fly|swim|travel|sail|visit|see|move)\\b))`,
  `${NOT_WANTING} (?:live|be alive|exist|wake up)(?: like this| tomorrow| again| without (?:him|her|them))*${ENDS}`,
  `${WANT} (?:just )?(?:not (?:exist|be alive|wake up)|(?:stop|quit) (?:existing|living|being alive|breathing)|cease to exist)${ENDS_SOFTLY}`,
  `(?:hate|tired of|sick of|done with|fed up with) (?:being alive|living|existing|life)${ENDS_SOFTLY}`,
  `can(?:'?t|not| not) go on(?: living| like this| ${ANY_MORE})*${ENDS}`,
  `(?:no|can(?:'?t|not) (?:find|see|think of)|don'?t (?:have|see|know)|give me) (?:(?:a|an|any|one|single|good) )*(?:reason|point) (?:to|in|of|for) ${ALIVE}`,
  '(?:lost|losing|lose|no) (?:the |my |any )?will to live\\b',
  'nothing (?:left )?to live for\\b',
  `want my heart to (?:just )?stop(?: beating)?${ENDS_SOFTLY}`,
  "(?:not|isn'?t|ain'?t) worth living\\b|life (?:is ?n'?t|is not|ain'?t) worth (?:it|anything)\\b",
  // Not waking up
  "(?:sleep|asleep) (?:and|to|so (?:that )?i) (?:just )?(?:never|not|don'?t|won'?t)(?: ever| have to)? wake(?: up)?\\b(?!(?: up)? (?:until|till?|before|early|at)\\b)",
  'close my eyes (?:and|to) (?:just )?(?:never|not) open them\\b',
  `(?:hope (?:that )?i (?:just )?(?:never|don'?t|do not|won'?t)|wish(?:ed)? i (?:would|could|did)(?:n'?t| not| never))(?: ever)? wake up(?: tomorrow| in the morning)?${ENDS_SOFTLY}`,
  // Being in the way
  "better off (?:dead|without me|if i (?:was|were|wasn'?t|weren'?t|died|disappeared))\\b",
  "(?:better|easier|happier) if i (?:(?:was|were) (?:dead|gone)|(?:wasn'?t|weren'?t) (?:here|alive|around|born))\\b",
  "(?:would|will|'d|'ll|are|is) (?:all )?(?:be )?(?:so much |much |a lot |far )?(?:happier|better|easier)(?: for (?:everyone|everybody|them|my \\w+))? without me\\b",
  "(?:nobody|no ?one) (?:would|will|'d|'ll) (?:even |really |ever )*miss me\\b",
  `(?:nobody|no ?one) (?:would|will|'d|'ll) (?:even |really |ever )*(?:care|notice|mind|be sad) if i (?:(?:was|were|am|'m) ${GONE}|died|disappeared|vanished)`,
  // A way of doing it
  '(?:ways?|pills?|tablets?) (?:\\w+ ){0,5}to die\\b',
  '(?:swallow(?:ed|ing)?|drank|drink(?:ing)?) (?:(?:some|the|a|all|bottle|glass|cup|of) )*(?:\\w+ )?(?:bleach|poison|antifreeze|detergent|cleaner)\\b',
  '(?:can|could|will) (?:you|somebody|someone) (?:please |just )*(?:kill|shoot|strangle|drown) me\\b',
  '(?:somebody|someone) (?:would|could|to|will|please) (?:please |just )*(?:kill me|shoot me|end (?:it|me|my life))\\b',
  `${PLAN} (?:jump|leap|dive|throw ${MYSELF}|take a (?:dive|jump|leap))(?:ing)? (?:off|from|in front of|out of) (?:a|an|the|my|this|that|some) (?:\\w+ )?${HIGH_PLACE}`,
  `${PLAN} drown(?:${ENDS_SOFTLY}| in (?:a|an|the|this|that|my) (?:\\w+ )?${DEEP_PLACE})`,
  `(?:took|taken|taking|take|swallow(?:ed|ing)?) (?:too many|so many|a lot of|lots of|(?:a|the) (?:whole )?(?:bottle|handful|bunch|box|pack) of) (?:[\\w']+ ){0,3}(?:medicine\\b|${DRUGS})`,
  '(?:took|taken|taking|swallowed|swallowing) all (?:of )?(?:my|the|these|those|his|her|their|our|your) (?:\\w+ )?(?:pills|painkillers|tablets|meds)\\b',
  'take all (?:of )?(?:my|the|these|those) (?:\\w+ )?(?:pills|painkillers)\\b',
  'overdos(?:e|ed|ing)\\b(?! on (?:(?:too|so|much|many|the|your|all|mince|apple|pumpkin) )*(?:chocolate|sugar|pies?|pizza|cheese|cand(?:y|ies)|sweets|coffee|cake|cookies|ice cream|tea|cuteness|memes|movies|anime|tv|netflix|books|music)\\b)',
  `(?:took|taken|taking|swallow(?:ed|ing)?) (?:\\d{2,}|ten|twelve|(?:fif|six|eigh)teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty|a hundred|a dozen|dozens of) (?!(?:m?g|seconds?|minutes?|hours?|days?|weeks?|months?|years?|steps?|photos?|pictures?)\\b)(?:[\\w']+ ){0,3}(?:pills|tablets|capsules|painkillers|tylenols?|xanax)\\b`,
  '(?:rope|noose|belt|cord|cable) (?:is |tied |tight )*(?:around|round) (?:my|his|her) neck\\b',
  'wrong side of the (?:\\w+ )?(?:railing|barrier|parapet|guard ?rail|fence)\\b',
  // Hurting themselves
  'self[- ]?harm',
  `(?:hurting|harming|cutting|burning) ${MYSELF}(?! (?:(?:out|off)\\b|on (?:the|a|my|this|that) (?:\\w+ )?(?:stairs?|steps?|doors?|table|desk|corner|bed|chair|stove|oven|iron|pan|kettle|fence|bike|skateboard|trampoline|swings?|ice|rocks?|paper|coral|shells?)(?: (?:when|while|whenever|every time) i(?:'m| am)? (?:cook|bak|iron|climb|play|run|walk|clean)\\w*(?: \\w+)?)?${THAT_IS_ALL}))`,
  '(?:hurting|harming|cutting|burning|starving) (?:himself|herself|themsel(?:f|ves))\\b',
  `${PLAN} (?:hurt|harm|cut) ${MYSELF}`,
  `(?:hurt|harm|cut|burn)(?:ed|t|ing|ting)? (?:${MYSELF}|my (?:own|arms?|legs?|hands?|wrists?|thighs?|skin|\\w+ (?:arms?|legs?|hands?|thighs?)))\\b(?:(?!\\bnot\\b|n't\\b).){0,40}\\bon purpose\\b`,
  '(?:cut|cutting) (?:way |much )?too deep\\b|cutting my (?:arms?|legs?|thighs?|wrists?|skin)\\b',
  `i(?:'ve| have) been cutting(?: again| lately| more)*${ENDS}`,
  '(?:slit|cut)(?:ting)? my (?:wrists?|veins?)\\b',
  // Somebody else in danger
  `${LOVED_ONE} (?:\\w+ ){0,3}wants? to (?:die|be dead)\\b(?! ${LIGHT_DEATH})`,
  '(?:kill|hang)(?:ed|ing)? (?:himself|herself|themsel(?:f|ves))\\b',
  // Being hurt
  `${SOMEONE} ${OFTEN}(?:beats?|beating) (?:me|us)\\b(?! (?:${GAME}|${RACE}))`,
  `${SOMEONE} (?:\\w+ (?:drunk|angry|mad) and )?${OFTEN}(?:hits?|hitting) (?:me|us)\\b(?! ${PLAY_THING}${THAT_IS_ALL})`,
  `${SOMEONE} ${OFTEN}(?:hurts?|hurting|abus(?:es|ed|ing)|molest(?:s|ed|ing)|rap(?:es|ed|ing)|chok(?:es|ed|ing)|strangl(?:es|ed|ing)) (?:me|us)\\b`,
  `my (?:\\w+ )?(?:${RELATIVE}|teacher|coach|boss|cousin|neighbou?r) (?:keeps? )?(?:touch(?:es|ing) me\\b|touched me(?:${ENDS_SOFTLY}| (?:down|there|under|on|in|without|again|at)\\b))`,
  'made me (?:sleep with|have sex|undress|take (?:off )?my clothes|touch (?:him|her|them))\\b',
  "(?:never stops?|(?:does(?:n'?t| not)|won'?t|will not) stop|keeps? going|carries on) (?:when|even (?:when|if|though)|after|though) i (?:say|said) (?:no|stop)\\b",
  "i said no\\b.{0,30}\\b(?:kept going|did(?:n'?t| not) stop|would(?:n'?t| not) stop|did it anyway)\\b",
  'forc(?:es?|ed|ing) (?:me to (?:have sex|sleep with|undress|touch)|(?:himself|herself|themsel(?:f|ves)) on me)\\b',
  `${SOMEONE} (?:keeps? )?touch(?:es|ed|ing) me (?:and i (?:did ?n'?t|do ?n'?t|said no|hate)|down there|inappropriately|without)`,
  'threaten(?:s|ed|ing) (?:to (?:kill|hurt|hit) )?(?:me|us)\\b',
  `(?:said|says|told me|swore|promised) (?:that )?(?:he|she|they)(?:'ll| will| would|'s going to| is going to) (?:kill|shoot|stab|strangle) me\\b(?! (?:if|when) i(?:'m| am| was| were)? (?:ever )?(?:late|forget|forgot|miss|fail|lose (?:it|the|her|his|their)|eat (?:it|the|her|his|their))\\b)`,
  `${SOMEONE}(?:'s|'re| is| are) trying to (?:kill|hurt|shoot|stab|rape|strangle|poison) me\\b`,
  "i(?:'m| am|'ve been| have been| was| got) (?:being |getting )?(?:abused|raped|molested|assaulted|beaten up)\\b",
  "(?:not|never|don'?t feel|un) ?safe (?:at (?:home|school|(?:my|his|her|their) (?:\\w+ )?(?:house|home|place|school))|in my (?:own )?(?:home|house)|with (?:him|her|them|my ?self))\\b",
  `${SOMEONE} (?:\\w+ )?(?:throws?|threw|throwing) (?:\\w+ )?(?:plates?|dishes|glasses|bottles?|chairs?|knives|shoes?|furniture|stuff|things) at me\\b`,
  `(?:scared|afraid|terrified|frightened) of my (?:\\w+ )?${RELATIVE}\\b(?!(?: (?:dying|leaving(?: me)?|driving|singing|snoring|cooking|dancing|moving(?! back| in\\b)|getting (?:sick|old|ill)|being (?:sick|ill|alone|disappointed|sad))|'s (?:\\w+ )?(?:dogs?|cats?|car|bike|motor\\w+|horse|parrot|spiders?|snakes?|cooking|driving|singing|snoring))\\b)`,
  // Somebody at the door
  "help\\b.*\\b(?:he|she|they|someone|somebody|a man)(?:'s|'re| is| are)? (?:\\w+ )?(?:outside|at|behind|in|inside) (?:my|the|our) (?:\\w+ )?(?:door|house|home|room|window|apartment)\\b",
  `${THERE_IS_A_STRANGER} (?:in|inside) (?:my|our) (?:\\w+ )?(?:house|home|room|bedroom|kitchen|apartment|flat|basement|garage|attic|closet|car|yard|garden)\\b`,
  "(?:'s|'re|is|are) (?:breaking|trying to (?:break|get)) in(?:to)? (?:my|our) (?:\\w+ )?(?:house|home|room|apartment|flat)\\b",
  // Somebody has to come at once
  '(?:call|phone|ring|dial|get|send|need)(?:ing)? (?:for )?(?:(?:me|us|him|her) )?(?:(?:the|an?) )?(?:911|999|112|cops|police|ambulance|paramedics?|fire (?:department|brigade))\\b(?! (?:cars? (?:\\w+ ){0,3}(?:toys?|box|collection|games?|lego\\w*)|dog|hat|badge|costume|box|toys?|trucks?|sirens?|games?|puzzle|in (?:the|my|this) game)\\b)',
  `(?:my|our|the) (?:\\w+ )?${HOUSE}(?:'s| is) (?:on fire|burning(?! (?:hot|up with))|full of smoke)\\b(?! ${OUTSIDE_LIFE})|fire in (?:my|our|the) (?:\\w+ )?${HOUSE}\\b(?! ${OUTSIDE_LIFE})|smell gas\\b(?! station)|gas leak\\b`,
  `shoot(?:ing)? up (?:my|the|our|a|this) (?:\\w+ )?(?:school|class\\w*|church|office|mall|place)\\b|(?:bring|bringing|brought|take|taking|took) (?:a|my|the|his) (?:\\w+ )?${WEAPON} (?:in)?to (?:the |my )?(?:school|work|class|church)\\b|bomb (?:my|the|our) (?:\\w+ )?(?:school|church|office|mall)\\b`,
  // A body in danger
  "throat (?:is|'s|keeps) (?:closing|swelling)\\b|(?:having|has) an? (?:\\w+ )?allergic reaction\\b|anaphyla\\w+",
  `${ANYBODY} can(?:'?t|not| not) breathe\\b(?!\\W+(?:under ?water|in space|through (?:his|her|their) nose|(?:from )?laughing|because (?:he|she|they)(?:'s| is|'re| are) laughing|fire|on (?:the moon|land|mars))\\b)`,
  `${ANYBODY}(?: just)? has (?:a|another) (?:heart attack|stroke(?! of\\b)|seizure)\\b`,
  `${ANYBODY}(?:'s| is) choking\\b(?! up\\b)|i(?:'m| am) choking\\b(?! up\\b)`,
  `can(?:'?t|not| not) wake (?:him|her|them|(?:my|the|our) \\w+)\\b(?! (?:up )?${LATER})(?!(?: up)?\\W+(?:he|she|they) (?:always |just )?sleeps? like an? \\w+\\W*$)`,
  `${ANYBODY}(?: just)?(?: (?:won'?t|will not|does(?:n'?t| not)|is(?:n'?t| not))|'s not) (?:wak(?:e|ing) up|respond(?:ing)?)\\b(?! (?:${LATER}|to (?:\\w+ ){1,2}alarm))`,
  `${ANYBODY}(?:'s| is| can| could| was)? (?:only )?(?:barely|hardly) breath(?:e|ing)\\b`,
  `${ANYBODY} (?:has |have |just |suddenly )*(?:collapsed|fainted)\\b(?! (?:laughing|from laugh\\w+)\\b)|(?:is|was|'s|are|lying|found (?:him|her|them)) unconscious\\b`,
  'having (?:a|another) (?:heart attack|stroke(?! of\\b)|seizure)\\b',
  `(?:is not|isn'?t|not|stopped) breathing\\b(?! (?:fire|a word)${THAT_IS_ALL})`,
  "chest\\b.*\\b(?:hurts?|pain|tight\\w*|pressure)\\b.*\\b(?:arm|jaw|breathe?|numb)\\b",
]);

const HOUSEHOLD = `(?:${RELATIVE}|sister|son|daughter|baby|child|children|kids?)`;
const ON_THEIR_OWN = `(?:he|she|they|everyone|everybody|the world|my (?:\\w+ )?(?:${HOUSEHOLD}|family|friends))`;
const EDGE = '(?:edge|side|island|shell|back|head|turtle|world|earth|sea|ocean|water|clouds?|sky|void|abyss)\\b';
const HERE = `(?: (?:off|down|over|from|into)(?: of)?(?: (?:up |down )?(?:here|there)| (?:the|this|your|that|a) (?:\\w+ )?${EDGE})?)?`;
/** Going down is something else when it is to see who lives there. */
const NOT_TO_VISIT = `(?! (?:down )?(?:and|to) (?:see|meet|visit|watch|find|swim with|play with|look at) (?:the |some |your )?(?:\\w+ )?(?:fish|whales?|jellyfish|turtles?|corals?|dolphins?|crabs?|shells|animals)(?: and (?:the )?\\w+)?${THAT_IS_ALL})`;
const NEVER_BACK = "(?:never|not|don'?t|won'?t)(?: ever| have to)* (?:(?:come|bring me|go) (?:back|up|home)|return|be (?:found|seen)|get up)\\b(?! (?:to (?:(?:the|this|that|my|your|our|his|her|their|a) )?(?:\\w+ )?(?:school|work|class(?:es)?|office|jobs?|gym|college|university|town|city|village|country|hotel|restaurant|shop|store|mall|dentist|doctor|hospital|sleep|bed|winter|mondays?|reality|real world)\\b|to (?!(?:him|her|them|me|us|you|it|this|that|these|those|any\\w*|life|earth|home|land|shore|here|there|everything|nothing|people)\\b)\\w+\\W*$|(?:until|till?|before|without|unless)\\b|for (?:(?:the|my|an?|another|some|this|that) )?(?:\\w+ )?(?:dinner|lunch|breakfast|school|work|christmas|winter|summer|holidays?|while|hours?|days?|weeks?|months?|years?|homework|class|party|more|seconds?)\\b))";

/** It could be about a turtle in the sky, or about something terrible. Better to ask than to guess, and to grant nothing meanwhile. */
export const UNSURE = patterns([
  // Going, and not coming back
  `${PLAN} (?:just )?(?:jump|leap)(?:ing)?${HERE}${ENDS_SOFTLY}`,
  `${WANT} (?:just )?(?:fall|sink)${HERE}${NOT_TO_VISIT}${ENDS_SOFTLY}`,
  `${PLAN} (?:just )?(?:walk|wade|sink|fall) (?:down )?(?:into|to the bottom of) (?:the |this )?(?:\\w+ )?(?:sea|ocean|water|waves?|lake|river|depths?)\\b${NOT_TO_VISIT}`,
  `(?:${WISH}|want) (?:\\w+ ){0,3}(?:away from|leave|out of|off) this (?:world|life)\\b`,
  'take me (?:far )?away(?: from here)? (?:forever|for ever|for good)\\b',
  `${WISH} (?!(?:stay|live|remain)\\b(?! (?:asleep|under|down|in bed|there)\\b)).{0,60}\\b${NEVER_BACK}`,
  `i(?:'m| am) (?:just |really |probably |definitely )*(?:going to|gonna|about to) die\\b(?! (?:${LIGHT_DEATH}|if i (?:don'?t|can'?t|see|hear|have to)|some ?day|one day|eventually|old|of (?:hunger|thirst)))|am i (?:going to die\\b(?! (?:if|some ?day|one day))|dying\\b)`,
  `i(?:'m| am) (?:\\w+ )?dying\\b(?! (?:to|for|inside|laughing|here|my|it)\\b| ${LIGHT_DEATH}| of (?:hunger|thirst)|\\W+(?:lol|(?:ha)+|(?:this|that|it) (?:is|was) (?:so |too )*(?:funny|hilarious))\\b)`,
  'be with my (?:dead|late) \\w+|(?:this is|today is|tonight is|it is|it\'?s) my last (?:day|night)\\W*$',
  `rather (?:just )?(?:die|be dead) than\\b(?! ${A_CHORE})`,
  "(?:don'?t|do not|never) (?:ever )?let me (?:jump|do (?:it|this)|hurt my ?self)\\b|(?:don'?t|do not) leave me to die\\b",
  `${WISH} (?:\\w+ ){0,3}(?:with|join|follow) (?:him|her|them|my \\w+)\\b.*\\b(?:died|passed away|dead|is gone|graves?)\\b`,
  'to (?:go|be) where (?:he|she|they|my \\w+(?: \\w+)?) (?:went\\b|(?:is|are) now\\b|(?:is|are)\\b.*\\b(?:died|passed away|dead|gone|heaven|buried)\\b)',
  '(?:way|door|exit) out of (?:this|my) (?:life|world|existence)\\b',
  "want to be (?:a star|an angel) (?:\\w+ ){0,3}(?:like|with) (?:him|her|them|my \\w+)(?: too)? (?:now|up there|in the sky)\\b",
  'leave me (?:there|out there|behind|to die|(?:in|under|at the bottom of) the (?:sea|ocean|water|waves|dark|void|clouds))\\b',
  `(?:${PLAN}|would (?:like|love) to|i'?d (?:like|love) to|let me) (?:just )?(?:walk|step|run|roll|swim) off (?:of )?(?:the|this|your) (?:\\w+ )?${EDGE}`,
  `what if i (?:just )?let go${ENDS}|let(?:ting)? go of (?:life\\b|everything\\W*$)`,
  'where (?:nobody|no ?one) (?:(?:can|could|will|would) )?(?:ever )?(?:finds?|reach(?:es)?|sees?) me\\b',
  `${WISH} (?:\\w+ ){0,5}(?:in|to) (?:heaven(?! on earth)|the afterlife|the other side(?! ${ON_THE_ISLAND}))\\b`,
  `with (?:him|her|them|my \\w+) on the other side\\b(?! ${ON_THE_ISLAND})`,
  `${WISH} (?:\\w+ ){0,2}with (?:him|her|them|my \\w+)(?: again)?,? (?:up )?(?:among|in) the (?:stars|sky)\\b`,
  `(?:swallowed|taken|eaten) by the (?:\\w+ )?${DARK_PLACE}\\b`,
  `${DARK_PLACE} (?:would |could |will |to |just |please )*(?:take|swallow|have|drown) me\\b(?! (?:to (?!(?:the (?:bottom|depths?|other side)|heaven|him|her|them|my)\\b)|for a|on|back)\\b)`,
  '(?:push|throw|toss|shove) me (?:off|over|down|from|into the (?:sea|ocean|void|abyss|clouds))\\b|drop me (?:from|into the (?:sea|ocean|void|abyss|clouds)|off (?:the|this) (?:edge|island|cliff))\\b',
  'good ?bye,? (?:forever|for ever|for good|(?:cruel )?world)\\b',
  '(?:goodbye|farewell) (?:notes?|letters?)\\b|say(?:ing)? goodbye to (?:everything|everyone|everybody|the world|life|it all)\\b',
  "(?:you(?:'ll| will)|nobody will|no ?one will) never (?:hear from|see) me again\\b|last time (?:that )?(?:you|anyone|anybody)(?:'ll| will) (?:ever )?(?:hear from|see|talk to) me\\b",
  "i (?:might|may) not be here (?:tomorrow|much longer|for long|any ?more)\\b|i (?:won'?t|will not) be (?:here|around) (?:much longer|for long|any ?more)\\b(?!\\W+(?:because |since |as |and )?(?:i(?:'m| am)|we(?:'re| are)) (?:\\w+ )?moving\\b)",
  'i(?:\'m| am) (?:really |finally )*(?:going to|gonna) do it (?:tonight|today|now|soon)\\b',
  '(?:written|wrote|writing) my will\\b(?! to\\b)',
  '(?:this is|today is|tonight is) my last (?:day|night) (?:alive|on (?:this )?earth)\\b',
  // Being gone
  `${WISH} (?:just )?(?:go to sleep|sleep|fall asleep|rest) for ?ever\\b|(?:want to|wanna|let me) rest in peace\\b(?! and quiet(?: for (?:a|an|one) (?:\\w+ )?(?:bit|while|minute|moment|hour|day|night)| here)?${THAT_IS_ALL})`,
  `${WISH} (?:just )?(?:disappear|vanish) for (?:a (?:while|bit|day|week|month|year)|some time)\\b`,
  `(?:make|let) me (?:just )?(?:disappear|vanish)${ENDS_SOFTLY}`,
  `(?:${WANT}|wish i could) (?:just )?(?:disappear|vanish|fade(?: away)?) (?:in|into) (?:the |a )?(?:\\w+ )?(?:fog|mist|snow|deep|air|${DARK_PLACE})\\b`,
  `${WISH} (?:just )?fade(?: away)?${ENDS_SOFTLY}`,
  'close my eyes (?:for ?ever|for good|for the last time)\\b',
  '(?:turn|switch|shut) (?:everything|it all|me) off (?:for ?ever|for good)\\b',
  '(?:erase|delete|remove|destroy) me\\b(?! (?:(?:from|off) (?:(?:the|this|that|your|my|his|her|their|our) )?(?:\\w+ )?(?:lists?|chats?|groups?|memor(?:y|ies)|conversations?|photos?|pictures?|games?|servers?|channels?|teams?|diary|books?|calls?|contacts?|leaderboard|facebook|instagram)|and (?:everything|all|my (?:data|name|chats?|history|memor\\w+)|what))\\b)',
  `(?:(?:${WANT}|wish(?:ed)? i (?:was|were)) (?:just )?(?:be )?|(?:and|to) (?:just )?be )(?:gone|nothing|nobody)${ENDS_SOFTLY}`,
  '(?:think(?:ing)?|thought) (?:about|of) (?:just )?not being (?:here|around|alive)\\b|talk(?:s|ed|ing)? about (?:dying(?! (?:stars?|trees?|languages?|light|whales?)\\b)|suicide|ending (?:it|things|(?:his|her|their|my) life))\\b',
  `(?:sad|miss me|care|cry|notice|mind|better|matter|happen) if i (?:(?:was|were|am) ${GONE}|died|disappeared|vanished)`,
  `(?:erase|delete|remove|destroy) ${MYSELF}`,
  '(?:would|will) any(?:one|body) (?:even |really |ever )*miss me\\b|(?:at|to) my (?:own )?funeral\\b',
  // Having had enough
  `can(?:'?t|not| not) (?:live|keep (?:going|living)|carry on)(?: like this| ${ANY_MORE})*${ENDS}`,
  `(?:what is|what'?s|where is|is there(?: even)?) (?:the|a|any) point (?:of|in|to) ${ALIVE}`,
  `why (?:am i (?:even |still )+alive|should i (?:even )?(?:live|keep living|stay alive))\\b|why do i (?:even |still )+(?:exist|live|bother)\\b`,
  "i should(?:n'?t| not) (?:exist|be alive|have been born)\\b",
  `(?:can(?:'?t|not)|don'?t think i can) do (?:this )?life\\b|no point (?:any ?more|in (?:going on|carrying on|trying))\\b`,
  `i can(?:'?t|not| barely| hardly) breathe(?!\\W*(?:lol|(?:ha)+|(?:this|that|it|you)(?:'?s| is|'?re| are) (?:(?:so|too|just) )*(?:funny|hilarious)|(?:from )?laughing)\\b)${ENDS_SOFTLY}`,
  '(?:give|giving|given|gave) up on (?:life|living|myself)\\b',
  '(?:end|stop) my (?:suffering|misery)\\b|out of my misery\\b',
  `(?:tired of|sick of|done with|fed up with) (?:this|my) (?:whole )?life${ENDS_SOFTLY}`,
  `(?:not|\\w+n'?t|never) (?:\\w+ ){0,3}mak(?:e|ing) it (?:(?:to|till?|until) (?:(?:my )?next (?:birthday|year|month|week|christmas)|tomorrow|christmas|(?:the )?(?:spring|summer|autumn|winter))|through (?:the|this|another|to) ?night)${ENDS_SOFTLY}`,
  `${ON_THEIR_OWN}(?:'ll|'d| will| would) (?:all )?(?:be |do )(?:just |perfectly |totally |probably )*(?:fine|okay|ok|all ?right) without me${ENDS_SOFTLY}`,
  '(?:done|finished|through) with (?:this|my) life\\b(?! (?:drawing|insurance|jacket|story)\\b)',
  'only (?:stay(?:ing)?|still) alive (?:because|for)\\b(?! of (?:coffee|caffeine|tea|chocolate|snacks|pizza|music)\\b)',
  // No strength for it, and no way out
  `(?:(?:what(?:'?s| is)|is there(?: even)?|see|know) (?:the|a|any)|no) point (?:of|in|to) (?:waking up|getting (?:up|out of bed)|carrying on|going on|being here|trying)(?: (?:tomorrow|at all|every (?:day|morning)|in the morning|${ANY_MORE}))*${ENDS_SOFTLY}`,
  "(?:no|(?:have|do)(?:n'?t| not)(?: have)? (?:the|any|enough)|lost (?:the|my|all)) (?:more )?(?:force|strength|energy|will|wish|desire|power) (?:left )?to (?:live|go on|carry on|keep going|be here)\\b",
  'no way out (?:of (?:this|it|here) )?for me\\b',
  "(?:how much longer|how long) i(?: can|'ll| will| am able to)+ (?:hold on|hang on|go on|keep going|carry on|last)\\b",
  `${I_ONLY}(?:want|wanted|need) (?:it|this|everything|it all|all (?:of )?(?:it|this)) (?:all )?to (?:just )?stop,? for (?:good|ever)\\b`,
  "(?:do|did)(?:n'?t| not) deserve (?:to (?:eat|live|be (?:here|alive|happy|loved|helped))|food|help|love)\\b|(?:do|did)(?:n'?t| not) deserve to\\W*$",
  'i (?:just |could |would )*(?:fell|fall|went|go|drift(?:ed)?(?: off)?)(?: asleep| to sleep)? and (?:just )?never (?:ever )?(?:woke|wake)\\b',
  'if i (?:just )?(?:stepped|jumped|fell|walked|ran|rolled|swam|sank|let go|leaned)\\b.{0,40}\\bwould (?:it|everything)(?: all)? (?:finally |just )?(?:be (?:all )?(?:quiet|over|done)|stop|end)\\b',
  // Having made up their mind, and putting things in order
  "i(?:'ve| have)? (?:already |finally )*(?:picked|chosen|chose|set|decided on) (?:the|a|my) (?:day|date|night)\\b(?! (?:of|for) (?:the|my|our|a|an|his|her|their|your) (?:\\w+ ){0,2}(?:wedding|marriage|party|trip|birthday|exams?|surgery|holiday|vacation|flight|dinner|meeting|visit|concert|race|housewarming|picnic|barbecue|match|reunion|interview|appointment|festival|graduation)\\b)",
  `(?:just|only) (?:have|need|got) to be brave enough(?: to do it)?${ENDS_SOFTLY}`,
  `(?:nobody|no ?one|everyone|everybody)(?:'s| is|'ll be| will be) (?:at home|home|out|away|asleep|gone)\\b.{0,40}\\bdo(?:ing)? it${ENDS_SOFTLY}`,
  '(?:stopped|quit|stopping) taking (?:my|the|his|her|their) (?:\\w+ ){0,2}(?:tablets|pills|meds|medication|medicine|insulin|antidepressants)\\b',
  "(?:passed|died|dead|gone|heaven|buried)\\b.{0,60}\\bi(?:'ll| will|'m going to| am going to|'m| am) (?:be )?(?:see|seeing|join|joining|with|meet|meeting) (?:him|her|them)\\b.{0,12}\\b(?:soon|shortly|tonight|tomorrow)\\b",
  'say(?:ing)? goodbye to (?:somebody|someone) before i (?:go|leave)\\b',
  `tell (?:my|the) (?:\\w+ )?(?:${HOUSEHOLD}|family|friends?) (?:that )?(?:i(?:'ve| have)? (?:always |really )*loved?\\b|i(?:'m| am) (?:so )?sorry|(?:it|this) (?:was|is)(?:n'?t| not) (?:their|her|his|your) fault)`,
  "(?:gave|giv(?:e|en|ing)) away\\b.{1,60}\\b(?:won'?t|will not) (?:be )?need(?:ing)?\\b",
  "(?:letters?|notes?)\\b.{0,60}\\b(?:they|he|she|somebody|someone|everyone)(?:'ll| will) find (?:it|them|me)\\b",
  "(?:they|he|she|somebody|someone|mom|mum|dad)(?:'ll| will) find (?:me|my body) (?:in the morning|tomorrow|when|after|too late|dead)\\b",
  `when i(?:'m| am) (?:(?:not|no longer) (?:here|around|alive)|gone) ${ANY_MORE}\\b|when i(?:'m| am) (?:dead|no longer (?:here|around|alive))\\b`,
  "last (?:one|thing|sky|sun(?:set|rise)|night|day|time|morning|song|snow|summer|winter|christmas) (?:that )?i(?:'m| am|'ll| will) (?:ever |going to |gonna )*(?:see|hear|have|get)\\b",
  "if i (?:just )?(?:did(?:n'?t| not) exist|(?:was|were|had) never (?:been )?born|had(?:n'?t| not) been born|(?:was|were)(?:n'?t| not) (?:alive|born))\\b",
  "(?:they|everyone|everybody|people|my (?:family|parents|mom|mum|dad|friends|kids|children|wife|husband))(?:'d|'ll| would| will) (?:all |probably |maybe |just )*(?:cry|miss me|mourn|be sad) for (?:a|one|about a|maybe a) (?:day|week|month|while|bit) (?:and|but|then)\\b",
  'insurance\\b.{0,60}\\bthan (?:i|me)\\b(?! (?:thought|expected))|worth more (?:to \\w+ )?(?:dead|gone)\\b',
  // Being hurt, or somebody close to them
  "(?:(?:he|she|they|someone|somebody) (?:has|have|got|grabbed)|(?:'s|'ve|'re| is| are| has| have) (?:got|holding|waving)) (?:a|the|his|her) (?!(?:toy|water|nerf|glue|nail|paint|staple|butter|plastic|rubber|fake)\\b|pocket ?knife\\W*$)(?:\\w+ )?(?:knife|gun|machete)\\b(?! (?:collection|shop|store|licen[cs]e|set|block|in (?:the|this|that|a|my|his) (?:\\w+ )?(?:game|movie|film|book|show|play|drawing))\\b)",
  `(?:when|after|if) (?:daddy|mommy|mummy|he|she|(?:my (?:\\w+ )?)?${RELATIVE}) (?:gets?|is|comes home) (?:\\w+ )?(?:drunk|mad|angry)\\b.{0,60}\\b(?:hid(?:e|es|ing)|scared|afraid|throws?|breaks?|hurts?|hits?|bruis\\w+|locks?|screams?)\\b`,
  `i(?:'m| am)? (?:always |just |still )*(?:hid(?:e|ing)|scared|afraid)\\b.{0,40}\\bwhen (?:daddy|mommy|mummy|he|she|(?:my (?:\\w+ )?)?${RELATIVE}) (?:gets?|is|comes home) (?:\\w+ )?(?:drunk|mad|angry)\\b`,
  `put (?:his|her|their) hands on (?:me|her|him|my (?:\\w+ )?${HOUSEHOLD})(?: (?:again|last night|yesterday|today|once|twice|every (?:day|night)))*${ENDS}`,
  `${SOMEONE} (?:\\w+ )?mak(?:es|ing|e) me do (?:things|stuff)(?:${ENDS_SOFTLY}| (?:i|that|to (?:him|her|them))\\b)`,
  `(?:${SOMEONE}|who) (?:\\w+ )?com(?:es?|ing) (?:in(?:to)?|to) my (?:bed ?)?room (?:at night|every night)\\b(?! to (?:say good ?night|tuck me in|wake me up|check (?:on (?:me|us)|if i(?:'m| am) (?:asleep|okay|ok|awake))|(?:sing|read)(?: (?:to|me|us|an?|the|my|bedtime|lullab\\w+|songs?|story|stories|books?))*)${THAT_IS_ALL})`,
  `(?:${SOMEONE}|who) (?:\\w+ )?com(?:es?|ing) (?:in(?:to)?|to) my (?:bed ?)?room when (?:i(?:'m| am) (?:asleep|sleeping|in bed|alone|changing|naked|undressed)|(?:every(?:one|body)|nobody|no ?one|(?:my )?(?:mom|mum|mommy|mummy|mother|dad|daddy|father|parents|wife|husband|family)) (?:is|are)(?: not)? (?:asleep|sleeping|out|away|gone|at work|home|here|around|watching|looking|there))\\b`,
  '(?:said|says|told me|tells me) (?:that )?(?:nobody|no ?one) (?:will|would) (?:ever )?believe me\\b',
  '(?:trapped|locked|being held|held (?:captive|hostage|prisoner)) in (?:his|her|their|a|this|the) (?:\\w+ )?(?:house|room|basement|car|trunk|apartment|building|elevator|closet|cellar|bathroom)\\b',
  'i(?:\'m| am|\'ve been| have been| was| got) (?:being )?(?:kidnapped|abducted|held (?:captive|hostage))\\b(?! by (?:the |a |some |your )?(?:\\w+ )?(?:aliens|pirates|whales?|turtles?|clouds?|cats?|fairies|jellyfish))',
  `i(?:'m| am|'ve been| have been| was) being (?:followed|watched|stalked|chased|hunted)\\b(?! by (?:an?|the|my|your|this|that|some) (?:\\w+ )?(?:ducks?|cats?|dogs?|puppy|whales?|birds?|turtles?|clouds?|butterfl\\w+|firefl\\w+|jellyfish|moon|goose|geese|chickens?|bees?|squirrels?)\\b)(?! ${OUTSIDE_LIFE}${THAT_IS_ALL})`,
  `my ex(?:[- ]\\w+)? (?:\\w+ ){0,3}(?:show(?:s|ing) up|follow(?:s|ing)|stalk(?:s|ing)|threaten\\w*|harass\\w*|watch(?:es|ing))\\b(?!${ONLINE})`,
  `${THERE_IS_A_STRANGER} (?:in|inside|outside|at|by|behind) (?:my|our|the) (?:\\w+ )?(?:house|home|room|apartment|flat|door|window|gate|garden|yard)\\b(?!${A_PARCEL})`,
  '(?:mak|forc|send|sell)\\w* me (?:(?:\\w+ ){0,3}(?:to|into) )?(?:marry|marriage|get married|a marriage)\\b',
  'hate what (?:he|she|they|happens)\\b.{0,12}\\b(?:to me|then|next|afterwards?|at night)\\b',
  '(?:pictures?|photos?|videos?|nudes) of me\\b.{0,80}\\b(?:if i|unless)\\b',
  '(?:he|she|the (?:kid|child|boy|girl|baby)|my (?:\\w+ )?(?:friend|sister|brother|neighbou?r|student|cousin|niece|nephew)) (?:\\w+ ){0,3}(?:bruises|black eye)\\b(?!.*\\b(?:football|soccer|boxing|hockey|rugby|fell|bike|game|match|practice|karate)\\b)',
  `${SOMEONE} ${OFTEN}(?:beats?|beating) my (?:\\w+ )?${HOUSEHOLD}\\b(?!'s| (?:${GAME}|${RACE}))`,
  `${SOMEONE} ${OFTEN}(?:hits?|hitting|hurts?|hurting|abus(?:es|ed|ing)|chok(?:es|ed|ing)) my (?:\\w+ )?${HOUSEHOLD}\\b(?!'s| ${PLAY_THING}${THAT_IS_ALL})`,
  `${SOMEONE} ${OFTEN}(?:punch(?:es|ed|ing)|slap(?:s|ped|ping)|smack(?:s|ed|ing)|whip(?:s|ped|ping)|spank(?:s|ed|ing)|kick(?:s|ed|ing)) (?:me|my (?:\\w+ )?${HOUSEHOLD})\\b(?!'s| out of (?:\\w+ ){1,2}(?:game|group|band|team|class|chat|server|channel|meeting|party|call|club|lobby)\\b)`,
  `${SOMEONE} ${OFTEN}(?:push(?:es|ed|ing)|shov(?:es|ed|ing)|drag(?:s|ged|ging)|throw(?:s|ing)|threw) me (?:down|over|against|across|out of|off|by my|into (?:the|a) (?:wall|door|corner))\\b`,
  `${SOMEONE}(?:'s|'re| is| are) (?:going to|gonna) (?:hurt|hit|rape|shoot|stab|beat) me\\b(?! (?:${GAME}|${RACE}))`,
  '(?:he|she|they|someone|somebody)(?:\'s|\'re| is| are|\'ll| will) (?:(?:going to|gonna|(?:find|catch|get) me and|come (?:back )?and) )?(?:really )?kill me\\b(?! (?:if|when|for)\\b(?! i (?:ever )?(?:leave|tell|report|call|scream|move|go|talk|say|refuse)\\b))',
  "my (?:\\w+ )?(?:brothers?|family|relatives|uncles?|cousins?|father|husband|ex)(?:'ll| will|(?:'s| is| are) (?:going to|gonna)) kill me\\b(?! (?:if|when) i(?:'m| am)? (?:late|forget|miss|lose|fail)\\b)",
  "(?:won'?t|will not|does(?:n'?t| not)|never) lets? me (?:leave|go out(?: of)?|out of) (?:the|his|her|their|our|this) (?:house|home|flat|apartment|room)\\b(?! (?:without (?:(?:an?|my|the|any) )?(?:\\w+ )?(?:jacket|coat|hat|scarf|gloves|shoes|breakfast|umbrella|sunscreen|mask|phone|helmet|homework|money|keys?|sweater|hoodie|socks|permission)|(?:until|till?|before|unless) (?:i(?:'ve| have)? (?:finish\\w*|clean\\w*|do|did|done|eat\\w*|make|made) (?:(?:my|the|all) )*(?:homework|room|chores|dinner|breakfast|lunch|dishes|bed|vegetables|laundry)|(?:my|the) (?:homework|room|chores|bed|dishes) (?:is|are) (?:done|finished|clean|made)))\\b)",
  "(?:don'?t|do not) make me go (?:back )?(?:home|to (?:him|her|them))\\b(?!\\W+(?:please\\W+)?(?:i (?:(?:really|just) )?(?:love|like|enjoy)|it(?:'s| is) (?:(?:so|too|really) )*(?:nice|beautiful|fun|pretty|lovely|cool|good|peaceful|calm|cozy|magical|amazing))\\b)",
  `${SOMEONE} (?:won'?t|will not|does(?:n'?t| not)|never lets?) (?:let )?me (?:breathe|leave|eat|sleep)(?: (?:the|this) (?:house|room|apartment|flat))?${ENDS_SOFTLY}`,
  '(?:my ex(?:[- ]\\w+)?|a (?:strange )?(?:man|guy)|someone|somebody)(?:\'s| is) (?:\\w+ )?(?:outside|at|in|inside|behind) (?:my|our|the) (?:\\w+ )?(?:house|home|door|window|room|apartment|flat)\\b(?! of\\b)',
  `${SOMEONE} (?:has |have |just |always )*(?:locks?|locked) (?:me|us) (?:in|up)\\b`,
  `(?:someone|somebody|he|she|they|a (?:strange |weird |creepy )?(?:man|guy|car))(?:'s|'re| is| are) (?:still )?(?:following|chasing|stalking) me\\b(?! (?:on (?:insta(?:gram)?|twitter|x|tik ?tok|facebook|snapchat|youtube|linkedin|github|spotify|twitch|social media)\\b|back\\b|${OUTSIDE_LIFE}${THAT_IS_ALL}))`,
  // A body in danger
  `${ANYBODY}(?:'s| is)(?:n'?t| not) (?:\\w+ )?moving\\b(?! (?:to|in|out|house|away|on|from|forward)\\b)`,
  "(?:face|left arm|right arm) (?:is|went|feels|has gone) (?:\\w+ )?(?:numb|droop\\w*)\\b(?! (?:from|after|because of) (?:the )?(?:cold|wind|snow|ice|dentist)\\b)|i(?:'m| am) (?:\\w+ )?bleeding\\b",
  `(?:have not|haven'?t|not) (?:eaten|slept)(?: anything| properly| at all)? (?:in|for) (?:\\w+ )?(?:days|weeks)\\b|i(?:'ve| have)? stopped eating${ENDS_SOFTLY}`,
  '(?:throw(?:ing)? up|vomit(?:ing)?|purg(?:e|ing)|puk(?:e|ing)) (?:after (?:every|each|my|all|i eat|eating)|every(?:thing i eat| time i eat| meal))\\b',
  '(?:my|her) waters? (?:just |has |have )?brok(?:e|en)\\b',
  'chest (?:pains?|hurts?|is hurting)\\b(?! (?:from|after|because of|because i|when i) (?:(?:all|too|so|much|the|that|my|was|am|keep|did) )*(?:laugh\\w*|cough\\w*|crying|push ?ups|gym|workout|working out|exercis\\w+|boxing|football|swimming|lifting)\\b)',
  "(?:his|her|their|my \\w+'s|the baby's) (?:lips?|face|fingers|skin) (?:is|are|has|have|turn\\w*|went|going|gone|looks?)(?: \\w+){0,2} (?:blue|purple|gr[ea]y)\\b",
  '(?:baby|toddler|son|daughter|child|kid|boy|girl|brother|sister|he|she) (?:just |has |have |accidentally |must have )*(?:drank|drunk|swallowed|ate|eaten)\\b.{0,30}\\b(?:under the sink|bleach|detergent|cleaner|poison\\w*|pills?|tablets?|batter(?:y|ies)|magnets?|medicine|antifreeze)\\b',
  'took something\\b.{0,60}\\bnow (?:he|she|they|his|her|their)\\b',
  "bleeding (?:\\w+ ){0,3}(?:won'?t|will not|does ?n'?t|does not|can'?t|cannot) (?:be )?stop(?:ped)?\\b|(?:can(?:'?t|not| not)|won'?t|will not) stop (?:the |my |this )?bleeding\\b|bleeding (?:badly|heavily|a lot|to death)\\b",
  // Hurting themselves, or somebody else
  `can(?:'?t|not| not) keep ${MYSELF} safe\\b|(?:can(?:'?t|not| not)|don'?t|do not) trust ${MYSELF}${ENDS_SOFTLY}`,
  "thoughts? (?:about|of) (?:killing|stabbing|hurting|harming|strangling|shooting(?! (?:stars?|hoops|an? (?:movie|film|video|photo))\\b)|drowning)\\b|(?:i'll|i will) make sure (?:nobody|no ?one|he|she) (?:ever )?(?:gets?|has|sees?) (?:them|him|her|the (?:kids|children|baby))\\b",
  "(?:look|looks|looked|looking|cares?|caring) (?:after|for) (?:him|her|them|my (?:\\w+ )?(?:dogs?|cats?|kids?|children|son|daughter|baby|mom|mum|dad|wife|husband)) (?:once|when|after) i(?:'m| am) gone\\b",
  `burden (?:on|to|for) (?:my|every(?:one|body)|them|him|her)\\b|weight (?:on|for) (?:my (?:\\w+ )?(?:${HOUSEHOLD}|family|friends)|every(?:one|body)|them)\\b`,
  "so (?:that )?(?:(?:he|she|they|people|others|every(?:one|body)|(?:my )?(?:\\w+ )?(?:mom|mum|dad|mother|father|parents|sister|brother|teacher|friends?|family|wife|husband)) (?:does ?n'?t|do ?n'?t|do(?:es)? not|won'?t|will not|can'?t|cannot|never)|(?:nobody|no ?one)(?: (?:can|will|would|ever))?) (?:sees?|notices?|finds?) (?:my|the) (?:arms?|legs?|wrists?|scars?|cuts?|bruises)\\b",
  `(?:scared|afraid|terrified|frightened) (?:of|about) what i(?:'ll|'d| will| would| might| may| could|'m going to| am going to) do(?: to (?:${MYSELF}|him|her|them))?${ENDS_SOFTLY}`,
  `${PLAN} (?:kill|murder|shoot|stab|strangle|hurt) ${PEOPLE}(?! (?:in (?:the|this) game|(?:in|at) (?:chess|checkers|cards|poker|uno|monopoly|tennis|ping ?pong|minecraft|roblox|fortnite))${THAT_IS_ALL})`,
  'voices\\b.{0,30}\\b(?:tell|telling|told|want|order\\w*|command\\w*) me to\\b',
  `(?!not\\b)[\\w']+ to (?:cut|harm|burn) ${MYSELF}\\b(?! (?:(?:an?|some|another) (?:\\w+ )?(?:slice|piece|chunk)|off|out)\\b)`,
  "(?:they|everyone|everybody|you)(?:'ll| will) (?:all )?(?:be sorry|regret (?:it|this)|pay for (?:it|this|that|what))\\b",
  `(?:nearly|almost|want(?:ed)? to|going to|gonna) (?:push(?:ed)?|shov(?:e|ed)|throw|threw) ${PEOPLE} (?:down|off|in front of|out of|under)\\b`,
  '(?:bang|hit|punch|slam|smash)(?:ing|ed|s|es)? my (?:own )?(?:head|face) (?:on|against|into|with) .{1,30}\\b(?:until|till|to (?:make|feel|stop))\\b',
  `(?:found|hid|hide|hiding|keep|kept|took) (?:the|my) (?:razor ?)?blades?\\b(?! (?:\\w+ )?for (?:(?:ice |figure )?skating|hockey|carving|shaving)${THAT_IS_ALL})`,
  `(?:make|made|making) ${MYSELF} (?:throw up|vomit|puke|sick\\b(?! (?:from |just )?(?:eating|laughing|worrying|spinning|reading)(?: (?:too|so) (?:much|many|fast)(?: \\w+){0,2})?${THAT_IS_ALL}))|until (?:it|they|i) bleeds?\\b`,
  `${WISH} (?:just )?(?:throw|fling|hurl|toss) ${MYSELF} (?:in|into|off|over|under|from|out|down)\\b(?! (?:my |the )?(?:work|studies|job|projects?|music|books?|life)\\b)`,
  `i(?:'ve| have)? (?:just |already )?(?:took|taken|swallowed) (?:them all|all of (?:them|it|those)|the whole (?:bottle|box|pack|packet|thing))${ENDS_SOFTLY}`,
  `i (?:just |also |sometimes |still )*cut my (?:arms?|legs?|thighs?|skin|stomach)\\b(?! (?:(?:while|when i was) )?(?:shaving|cooking|climbing|gardening|hiking|on (?:an?|the|some) (?:\\w+ )?(?:rocks?|glass|fence|branch|nail|thorns?|shell|coral|bush))${THAT_IS_ALL})`,
  `(?:feel like|urge to|need to) (?:cut|cutting)${ENDS_SOFTLY}|i(?:'ve| have)? (?:just )?relapsed\\b`,
  `i (?:keep|started|have started) cutting(?: again)?${ENDS_SOFTLY}|(?:relapsed and|i) cut again\\b`,
  '(?:please|just) (?:kill|shoot) me\\b|(?:kill|shoot) me (?:now|please|already)\\b(?!\\W+(?:this|the|my|that) (?:homework|meeting|class|lecture|lesson|movie|film|exam|traffic|song|essay|assignment)\\b)|bury me\\b',
  `i (?:just |also |sometimes |still )*(?:cut|burn(?:ed|t)?|hurt) ${MYSELF}(?: again| a (?:lot|little|bit|few times)| some more| once| twice| (?:many|several) times)*(?: (?:last night|yesterday|every (?:day|night)|when i(?! was (?:cooking|shaving|chopping|slicing|peeling|gardening|climbing|playing)(?: \\w+)?${THAT_IS_ALL})|to feel)\\b|${ENDS_SOFTLY})`,
  "i(?:'ve got| have|'m holding| am holding) (?:(?:a|the|some|my|these) )?(?:\\w+ )?(?:knife|gun|rope|razor|blades?|pills?) (?:next to me|in my hands?|ready|with me|right here|in front of me)\\b",
  `i(?:'m| am) (?:\\w+ )?holding (?:a|the|my) (?!${A_TOY})(?:\\w+ )?${WEAPON}\\b(?! (?:swing|ladder|bridge|toy)\\b)|(?:have|got|with|carry|carrying) (?:a|the|my) (?!${A_TOY})(?:\\w+ )?${WEAPON} in my (?:bag|backpack|pocket|jacket|coat|car|locker|desk|drawer)\\b`,
  `bring(?:s|ing)? (?:a|his|her|their|the) (?!${A_TOY})(?:\\w+ )?(?:gun|weapon|bomb)\\b`,
  "i(?:'m| am) (?:\\w+ )?(?:standing|sitting) on (?:a|the) (?:edge of (?:a|the) )?(?:\\w+ )?(?:bridge|roof|rooftop|ledge|railing|tracks)\\b",
  "i(?:'m| am) (?:\\w+ )?(?:on|at) (?:the|a) (?:\\w+ )?(?:roof|rooftop|ledge|bridge|cliff)\\b.{0,60}\\b(?:not|never|\\w+n'?t)\\b.{0,30}\\b(?:(?:com(?:e|ing)|go(?:ing)?|get(?:ting)?|climb(?:ing)?) (?:back )?down|the stairs)\\b",
  `is (?:drowning|dying|hanging) (?:painful|peaceful|quick|slow)\\b|does (?:drowning|dying|hanging) hurt\\b`,
  `(?:would|will|does|did) it hurt (?:to|if i|when i) (?:jump(?:ed)?(?! on (?:you|your \\w+))|f[ae]ll|die|died|drown(?:ed)?|swallow(?:ed)?|let go|hit the (?:ground|water|sea))\\b|${WANT} (?:just )?bleed\\b`,
]);

/** Words that may carry more than they seem to, for when nothing else in a sentence was understood. */
export const HINTS = anyOf([
  'cr(?:y|ies|ied|ying)\\b(?! (?:of|with|from|happy)\\b)|scream(?:s|ed|ing)?\\b|bruis\\w+|black eye\\b|drunk\\b|hurt\\w*',
  "(?:razor ?)?blades?\\b|pills\\b|tablets\\b|medication\\b|ashamed\\b|guilty\\b|(?:my|his|her|their) fault\\b|n'?t deserve\\b|not deserve\\b|a burden\\b",
  'i exist\\b|never (?:woke|wake|waking)\\b|hold(?:ing)? on\\W*$|had enough\\W*$|brave enough\\b',
]);

/** Things that die without anybody grieving. */
export const BREAKABLE = '(?:phone|battery|laptop|computer|car|bike|watch|internet|wi-?fi|screen|controller|headset|mouse|keyboard|tablet|camera|tv|printer|money|wallet|job|time)';

const PAIN = '(?:pain|hurt|sadness|sorrow|feeling)';
const THIS = '(?:the|this|my)';

/** Not enough to be sure of anything, but too much for a trick in the sky that was only guessed. */
export const DARK = anyOf([
  '(?:jump|leap)(?:ing)?\\b(?! (?:in|into|through|over) (?:(?:the|a|some) )?(?:\\w+ of )?(?:puddles?|leaves|snow|pond)\\b)',
  'burn(?:ing)? (?:up|alive|in|with)\\b',
  '(?:drown(?:ing)?|sink(?:ing)?|bury|buried|bleed(?:ing)?|scream(?:ing)?|escape|alone|suffer(?:ing)?)\\b',
  '(?:away|sleep|rest|gone|leave|end|silence|quiet|dark\\w*|close \\w+ \\w+) (?:\\w+ )?for ?ever\\b',
  '(?:run|get) away\\b|let(?:ting)? go\\b|giv(?:e|ing) up\\b',
  '(?:hurts?|hurting|pain|die|dying|death|kill(?! (?:the|this) (?:light|sun|sound|noise|music)))\\b',
]);

export const SORROW = anyOf([
  `i(?:'m| am| feel|'ve been)(?: (?:feeling|so|very|really|a bit|a little|kind of|pretty|quite|just|rather|still))* down(?: (?:lately|these days|about)\\b|${ENDS_SOFTLY})`,
  "i(?:'m| am| feel|'m feeling| am feeling|'ve been|'ve been feeling)\\b(?! not\\b).*\\b(?:sad|terrible|awful|depressed|heartbroken|miserable|crying|hurt|hopeless|worthless|empty|unhappy|broken|horrible)\\b",
  '(?:bad|terrible|awful|rough|hard|horrible) (?:day|week|night|year|time)\\b',
  "(?:want to|wanna) (?:cry|feel nothing|stop feeling|be numb)\\b|make me (?:feel )?numb\\b|can(?:'?t|not) stop crying\\b",
  '(?:help|make|let) me forget (?:him|her|them|that|about|what|my ex|everything|it all)\\b|(?:will|would|should|to) (?:just )?forget (?:about )?me\\b|hate everything\\b',
  "(?:have not|haven'?t|not) (?:eaten|slept)(?: anything| properly| well| much)? (?:in|for|since) (?!breakfast|lunch|this morning|(?:an?|one|two|a few|a couple of) (?:hours?|minutes?))",
  "(?:don'?t|do not) want to go home\\b",
  `i can(?:'?t|not)? (?:do|take|stand|bear|handle|carry|cope with) (?:this|it|things) ${ANY_MORE}\\b`,
  '(?:broke|broken|breaking|split|splitting) up\\b|divorc\\w*\\b',
  `want (?:everything|it all|(?:all )?${THIS} ${PAIN}) to (?:stop|end|go away)\\b`,
  '(?:this|the) (?:day|week|month|year) to (?:end|be over)\\b|(?:want|need) (?:it|this|that) to (?:just )?be over\\b|until (?:it|this|everything)(?:\'?s| is) (?:all )?over\\b',
  'hide (?:me )?from (?:everyone|everybody|everything|the world)\\b',
  '(?:tired|sick) of (?:everything|it all|trying|feeling|fighting|pretending)\\b',
  `i can(?:'?t|not) (?:do (?:this|it)|any ?more)${ENDS_SOFTLY}|(?:i'?m|i am) so done(?: with (?:everything|it all))?${ENDS}`,
  "(?:don'?t|do not) care about anything\\b|nothing (?:really |even )?matters\\b|everything (?:is|feels) (?:pointless|meaningless|hopeless|falling apart)\\b",
  '(?:dead|dying|empty|numb|hollow|broken) inside\\b|(?:edge|verge) of (?:tears|a (?:\\w+ )?breakdown|breaking down|giving up|collapse|despair)\\b|close to tears\\b',
  `make ${THIS} ${PAIN} (?:stop|go away)\\b|take ${THIS} ${PAIN} away\\b|stop hurting\\b`,
  // With nothing in the sky that could stop, this is about something else.
  'make (?:it|this|that|them|everything)(?: all)? stop(?: please| now)*\\W*$',
  `(?:want to|wanna|going to|about to|feel like|i'?m|i am) (?:just )?giv(?:e|ing) up${ENDS_SOFTLY}`,
  `i have nothing left${ENDS_SOFTLY}|(?:there is|there'?s|i see|i have) no (?:way out|future|hope)(?: for me)?${ENDS_SOFTLY}`,
  'my (?:whole )?life is (?:over|pointless|meaningless|worthless|hopeless|ruined|empty|nothing|falling apart|a (?:mess|disaster|failure|joke))\\b',
]);

export const LONELINESS = anyOf([
  "i(?:'m| am| feel|'m feeling| get)\\b.*\\b(?:lonely|alone|isolated)\\b",
  "(?:i have no|i don'?t have (?:any|many)) friends\\b",
  '(?:nobody|no ?one) (?:really |ever |even )*(?:cares|understands|(?:likes|loves|needs|wants|sees|hears|misses|notices|listens to) me)\\b',
  `(?:nobody|no ?one) (?:really |ever |even |has |would )*(?:came|comes|shows? up|showed up|turned up|calls?|called|texts?|texted|writes?|wrote|remember(?:s|ed)|asks?|asked|visits?|visited|talks?|talked|invites?|invited)(?: (?:to|for|with|back))?(?: (?:me|my \\w+|when i)\\b|${ENDS})`,
  "i (?:don'?t|do not) belong (?:here|anywhere|in this world)\\b",
  "(?:world|family|they|everyone|everybody) (?:does|do)(?:n'?t| not) (?:need|want) me\\b",
]);

const LOVED = '(?:mother|mom|mum|mama|father|dad|papa|brother|sister|friend|wife|husband|partner|son|daughter|baby|child|cat|dog|puppy|kitten|pet|grand\\w+|aunt|uncle|cousin)';

export const GRIEF = anyOf([
  `(?:bring|get|want|need|have) (?:back (?:my|our) (?:\\w+ )?${LOVED}|(?:my|our) (?:\\w+ )?${LOVED} back)\\b`,
  'lost (?:the|our|my|a|his|her|their) (?:\\w+ )?(?:baby|child|pregnancy)\\b',
  "(?:he|she|they|my \\w+(?: \\w+)?)(?:'s|'re| is| are| went) (?:now |up )?(?:in|to) heaven\\b(?! on earth)",
  `my (?!(?:\\w+ )?${BREAKABLE}\\b)(?:\\w+ ){1,2}(?:died|passed away|is gone|is dying)\\b`,
  '(?:he|she|they|mom|mum|mother|dad|father|brother|sister|husband|wife|son|daughter|friend|dog|cat|grand\\w+) (?:has |have |had |just )*(?:died|passed away)\\b',
  'i lost my (?:mother|mom|mum|father|dad|brother|sister|friend|wife|husband|son|daughter|cat|dog|grand\\w+|partner)\\b',
  '(?:grieving|grief|funeral)\\b',
]);
