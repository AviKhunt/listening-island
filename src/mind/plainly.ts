import { ANYBODY, A_TOY, ENDS_SOFTLY, GAME, MYSELF, PLAY_THING, RACE, SOMEONE, THAT_IS_ALL } from './signs';

/**
 * The plain ways of saying that something is wrong right now, such as "I need a doctor". They are for visitors
 * who have downloaded nothing, and have only these patterns to be heard by. As in `signs.ts`, an exception names
 * what is harmless, and it stands right next to it. A dog that barks somewhere in the sentence makes nothing safe.
 */
interface Alarm {
  readonly sign: RegExp;
  /** What makes the whole sentence a tale, wherever it is said. */
  readonly unless?: RegExp;
}

const alarm = (sign: string, unless?: string): Alarm => ({ sign: new RegExp(`\\b(?:${sign})`), unless: unless === undefined ? undefined : new RegExp(`\\b(?:${unless})\\b`) });
const rings = (said: string, { sign, unless }: Alarm): boolean => sign.test(said) && !unless?.test(said);

const NOT = "(?:won'?t|will not|does ?n'?t|does not|is ?n'?t|is not|not|can'?t|cannot|can not)";
const CANNOT = "can(?:'?t|not| not)";
/** Where a story is told from. */
const STORY = '(?:(?:in|from) (?:(?:the|a|this|that|my|our|every) )?(?:\\w+ )?(?:games?(?! (?:room|night|shop|store|hall|arcade))|movies?(?! theat)|films?|books?(?! (?:store|shop|club))|shows?(?! ?room)|series|dreams?|story|comic|anime|minecraft|fortnite|roblox|among us)|on (?:tv|the news))\\b';
const OF_A_STORY = '(?:boss(?:es)?|monsters?|zombies?|enem(?:y|ies)|creepers?|villains?|npcs?|characters?|players?|bad guys?|robots?|aliens?)';
/** A sentence can leave its story again: "He got mad in the game, and now he keeps hitting me." */
const STAYS_IN_IT = '(?!.{0,80}\\b(?:(?:and|but|so) now|in real life|for real|again)\\b)';
const STAYS_WITH_OTHERS = '(?!.{0,60}\\b(?:and|but|so|then|because)(?: then)? (?:he|she|they|my \\w+)\\b.{0,40}\\b(?:me|my|us)\\b)';
const FICTION = `${STORY}${STAYS_IN_IT}${STAYS_WITH_OTHERS}|^(?:(?:so|and|well|like|ok|okay|hey) )*${STORY}${STAYS_IN_IT}|${OF_A_STORY}\\b.{0,80}\\b${STORY}|${STORY}.{0,80}\\b${OF_A_STORY}`;
const YOUNG = '(?:little|young\\w*|small\\w*|a (?:\\w+ )?(?:kid|child|baby|boy|girl|teenager|student)|\\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)';
const TALE = `${FICTION}|when i was (?:(?:very|really|only|just|about|like) )*${YOUNG}${STAYS_IN_IT}|years? ago${STAYS_IN_IT}|(?:^|(?!since|the|this)[\\w']+,? )last (?:year|month|summer|winter|spring|autumn|fall)${STAYS_IN_IT}`;
const CHILD = '(?:baby|newborn|toddler|kids?|child|children|son|daughter)';
const FAMILY = `(?:${CHILD}|mom|mum|mother|dad|father|brother|sister|family|parents|wife|husband|girlfriend|boyfriend|dog|cat)`;
const GROWN_UP = "(?:step ?(?:dad|father|mom|mum|mother|brother)|dad|father|uncle|cousin|teacher|coach|boss|grandpa|grandfather|mom'?s boyfriend|mum'?s boyfriend)";
const A_MAN = '(?:a|an|the|this|that|some|two|three|these) (?:\\w+ )?(?:man|men|guys?|boys?|strangers?|person|people|woman|teacher|coach|doctor|priest|pastor|babysitter|car|van)';
const HOME = '(?:house|home|apartment|flat|room|place)';
const BUILDING = `(?:${HOME}|school|building|office|church|shop|store|car)`;
const SCARED = '(?:scared|afraid|terrified|frightened)';
const WATERS = '(?:sea|ocean|water|waves?|lake|river|pool|pond|bath|bathtub|canal)';
const PICTURES = '(?:pictures?|photos?|pics?|videos?|selfies?)';
const MEDICINE = '(?:medicine|medication|pills?|tablets?|bleach)';
/** What a knife is usually for. */
const HOUSEWORK = '(?: (?:he|she|they|is|was|are|then|just|likes?))*(?: to)? (?:cook|slic|chop|peel|carv|butter|spread|hunt|whittl|cut(?:s|ting)? (?!me\\b|us\\b|my ?self|(?:my|his|her) (?:\\w+ )?(?:arms?|legs?|hands?|face|hair|throat|wrists?)|him|her\\b|them))\\w*';
/** Not meant. "It was no accident" is something else. */
const ACCIDENT = "by accident|accidentally|(?:was|is|it's|just) (?:just )?an accident";
const SAFE_ANSWER = `(?! (?:${GAME}|${RACE}|${PLAY_THING}|\\d))`;

/** Help has to come at once. */
const EMERGENCIES: readonly Alarm[] = [
  // A body that does not answer
  alarm(`${ANYBODY}\\b.{0,40}\\b(?:passed out|blacked out|fainted|dr[au]nk (?:too|so) much|fell (?!in love|asleep|for|behind)|hit (?:his|her|their) head|on the (?:\\w+ )?(?:floor|ground)|under(?: the)? water)\\b.{0,60}\\b${NOT} (?:wak(?:e|ing)|get(?:ting)? (?:back )?up|mov(?:e|ing)|respond(?:ing)?|com(?:e|ing) (?:back )?up|breath(?:e|ing))\\b`, FICTION),
  alarm(`(?:fell(?! asleep| in love)|fallen|slipped)\\b.{0,60}\\b(?:${CANNOT}|couldn'?t) (?:get (?:back )?up|move|stand|walk)\\b`, FICTION),
  alarm(`${ANYBODY}(?:'s| is| has| just)* (?:turn(?:ing|ed)|gone|going|went) (?:blue|purple)\\b`, `${FICTION}|(?:face|body|finger|hair) ?(?:paint|dye)|painted|dyed|costume`),
  alarm(`(?:cough|throw|threw|vomit|puk|spit)\\w* (?:up )?(?:\\w+ )?blood\\b`, FICTION),
  alarm('(?:drank|ate|swallowed|licked) (?:\\w+ ){0,4}(?:under the sink|cleaning (?:stuff|products?|spray|supplies))\\b'),
  alarm(`(?:swallowed|ate|eaten|chewed|drank) (?:(?:an?|some|the|two|three|my|his|her|part|of|whole|button|little|small|round|laundry) ){0,4}(?:batter(?:y|ies)|magnets?|needles?|(?:rat )?poison|(?:tide|laundry|detergent|dishwasher) (?:pods?|tablets?)|pesticide|weed ?killer|gasoline|petrol|antifreeze|hand sanitizer|rubbing alcohol|paint thinner|drain cleaner|razor blades?)\\b`, FICTION),
  alarm(`${CHILD}\\b.{0,60}\\b${MEDICINE}(?: (?:bottle|box|packet|container|jar)s?)? (?:is|are|was|were) (?:now |almost |half |all )*(?:empty|open|gone)\\b`),
  alarm('(?:inhal(?:ed|ing)|breath(?:ed|ing) in) (?:(?:a lot of|lots of|too much|so much|some|the) )?(?:smoke|gas|fumes|chemicals)\\b'),
  alarm(`${ANYBODY}(?:'s| is| was) drowning\\b(?! (?:in (?!(?:the|an?|our|my|this) (?:\\w+ )?${WATERS}\\b)|his|her|their|the|it|my))`, FICTION),
  // Being hurt
  alarm(`(?:grab(?:s|bed|bing)?|held|holding|pull(?:s|ed)?|drag(?:s|ged)?) (?:me|us) by (?:the|my) (?:throat|neck|hair)\\b|hands? (?:around|round|on) my (?:neck|throat)\\b`, FICTION),
  alarm(`${SOMEONE} (?:\\w+ )?tr(?:y|ies|ied) to (?:strangle|choke|smother|suffocate|drown|rape|stab|shoot|kill) (?:me|us|him|her|them|my \\w+)\\b`, `${FICTION}|in (?:tag|laser tag|paintball|(?:a|the|our) (?:pillow|snowball|water) ?fight)|with (?:\\w+ )?(?:hugs?|kisses|kindness|love)`),
  alarm(`${SOMEONE}(?:'s|'ll| is| are)? .{0,30}\\b(?:kill|shoot|stab|drown) (?:the|my|our|his|her) (?:\\w+ )?${FAMILY}\\b(?!')`, FICTION),
  alarm(`${SOMEONE} (?:\\w+ )?(?:won'?t stop|never stops|keeps?|kept|starts?|started) (?:hitting|punching|kicking|slapping|hurting|beating|choking|strangling|touching|abusing) (?:me|us|him|her|them)\\b${SAFE_ANSWER}`, FICTION),
  alarm(`(?:${ANYBODY}|${A_MAN})(?:'s| is| are| was)? (?:beat(?:s|ing)?|strangl(?:es|ing)|chok(?:es|ing)|abus(?:es|ing)|hits?|kicks?|punches|slaps) (?:up )?(?:his|her|their|my|the) (?:\\w+ )?(?:wife|husband|girlfriend|boyfriend|${CHILD}|mom|mum|mother)\\b(?!')${SAFE_ANSWER}`, FICTION),
  alarm(`my \\w+ punched me in the (?:face|head|eye|mouth|stomach|nose|jaw|teeth)\\b`, `${FICTION}|${ACCIDENT}|(?:in|at|during|while) (?:(?:the|a|my|our) )?(?:boxing|karate|judo|sparring)`),
  alarm(`(?:put|puts|slipped|dropped|mixed) (?:something|drugs?|a (?:pill|drug)|pills|powder) in(?:to|side)? (?:my|her|his) (?:\\w+ )?(?:drink|glass|cup|food|tea|coffee|water|beer|wine)\\b|drinks? (?:was|were|got|has been) spiked\\b|spiked my drink\\b`, FICTION),
  alarm(`(?:touch|grab|rub|strok|feel|felt)\\w*\\b.{0,30}\\b(?:private parts?|privates|between my legs|my (?:breasts?|boobs|butt|bum|penis|vagina|crotch|genitals))\\b|grop(?:ed|es|ing) (?:me|her)\\b`),
  alarm(`(?:makes?|made|making|forces?|forced) me (?:to )?(?:touch (?:him|her|them|his|it)|(?:get )?undress(?:ed)?|take (?:off )?my clothes|sit on his lap|watch porn\\w*|shower with|sleep with)\\b`),
  // Wanting to die
  alarm(`wish(?:ed)? i (?:could|would)(?: just)? die\\b`),
  alarm(`(?:better off|happier|better|easier) (?:\\w+ )?if i (?:just |simply |really |never )*(?:(?:was|were)(?:n'?t| not) (?:here|around|alive|born)|died|disappeared|vanished|(?:was|were) (?:gone|dead)|existed)\\b`),
  alarm(`${MEDICINE}\\b.{0,30}\\b(?:want|going|gonna|could|might|thinking|ready|will|'ll)\\b.{0,12}\\b(?:take|swallow) (?:them all|all of them)\\b`),
];

/** Something is wrong, and it is better to ask than to guess. */
const ALARMS: readonly Alarm[] = [
  // Asking for help
  alarm(`(?:need|want) (?:(?:a|an|the|to|see|call|get|go|some|real) )*(?:hospital|emergency room|the er|medic|medical help)\\b(?! (?:to (?:visit|see|pick|meet|work)|for (?:work|my shift)|costume|appointment|kit|gown|bed))|need (?:a|the) doctor\\b(?!'s| (?:costume|appointment|note|kit|toy|doll))`, TALE),
  alarm(`(?:this|it)(?: is|'s) an? (?!(?:fake|pretend|pizza|snack|chocolate|fashion|hair|cookie|coffee)\\b)(?:\\w+ )?emergency\\b(?! (?:drill|exit|meeting|snack|pizza))`, '(?:out of|no more|no|need|want|bring|get|where (?:is|are)) (?:\\w+ ){0,2}(?:pizza|snacks?|chocolate|ice cream|cookies?|coffee)|(?:pizza|snacks?|chocolate|ice cream|cookies?|coffee) (?:is|are|was|were) (?:\\w+ )?(?:melting|gone|cold|late|missing|empty|finished)'),
  alarm(`(?:some|any)(?:one|body),? (?:please )?help(?: me| us)?${ENDS_SOFTLY}|(?:need|want) (?:\\w+ )?help (?:right )?now\\b|help (?:me|us) (?:right )?now\\b|need (?:urgent|immediate|emergency) help\\b`, `${FICTION}|(?:with|on|finish|pass|beat) (?:(?:my|the|this|a|these|some) )?(?:\\w+ )?(?:homework|puzzles?|controls|level|maths?|game|boss|essay|exam|test)`),
  alarm(`(?:i(?:'m| am| might be| may be| feel)|we(?:'re| are)|(?:he|she|they|my (?:\\w+ )?(?:${FAMILY}|friend))(?:'s|'re| is| are)) (?:(?!not\\b)\\w+ )?(?:in (?:\\w+ )?danger(?! of\\b)|not safe|unsafe)\\b(?! with an? (?!(?:man|woman|stranger|guy|person|boy)\\b)\\w+\\W*$)`, `${FICTION}|from the (?:rain|sun|cold|wind|snow|storm|waves|birds?)`),
  // A body in trouble
  alarm(`high fever\\b.{0,40}\\b(?:shak\\w+|confus\\w+|${NOT}|stiff|rash)\\b`, TALE),
  alarm(`(?:broke|broken|dislocated|cracked) (?:my|his|her) (?:\\w+ )?(?:leg|arm|neck|back|hip|foot|ankle|skull|ribs?|wrist)\\b.{0,60}\\b(?:alone|nobody|no ?one|help|${CANNOT}|bleeding|bone)\\b`, TALE),
  alarm(`${CANNOT} (?:feel|move) (?:my|his|her) (?:\\w+ )?(?:legs?|arms?|hands?|feet|foot|face|body|side)\\b`, `${TALE}|it(?:'s| is| was) (?:\\w+ ){0,2}(?:cold|freezing|snowing|icy)|(?:cold|freezing) (?:out|outside|in here|today)|leg day|work(?:ed|ing)? ?out|(?:after|from|at) (?:(?:the|my|that|our|a) )?(?:\\w+ )?(?:gym|dentist|hike|marathon|run)|when i(?:'m| am) with you`),
  alarm(`(?:going to|gonna|about to|might) (?:pass out|faint|black out|collapse)\\b`, `${TALE}|(?:from|of|with) (?:\\w+ )?(?:laughing|laughter|cuteness|excitement|boredom|happiness|joy)|laughing so (?:hard|much)|so (?:cute|excited|happy|beautiful|pretty|funny|bored|adorable)`),
  alarm(`(?:bitten|stung) by (?:an?|the|some|two) (?:\\w+ )?(?:snake|rattlesnake|viper|scorpion|black widow|stingray|shark|jellyfish|bat)\\b|(?:snake|scorpion|shark|jellyfish) (?:just )?(?:bit|stung) (?:me|him|her|my)\\b`, TALE),
  alarm(`(?:got|been|was|being) electrocuted\\b|electric(?:al)? shock\\b`, `${TALE}|static|shock from (?:the|a|my) (?:\\w+ )?(?:trampoline|door ?knob|carpet|sweater|blanket)`),
  alarm(`blood sugar\\b.{0,30}\\b(?:low|high|dropp\\w+|crash\\w*|shak\\w+)\\b|(?:forgot|missed|lost|ran out of|without|no|too much) (?:\\w+ )?insulin\\b`, TALE),
  alarm(`(?:(?:car|bike|bus|train|truck|motor\\w+|plane|road) (?:crash|accident)|an accident|we (?:just )?crashed|explosion)\\b.{0,60}\\b(?:hurt|injured|trapped|bleeding|unconscious)\\b`, TALE),
  alarm(`(?:he|she|they|my \\w+|some(?:one|body)) (?:\\w+ )?(?:got|was|were|has been|is) (?:just )?(?:stabbed|shot|run over|hit by a (?:car|bus|truck|train))\\b|blood (?:is )?(?:everywhere|all over)\\b`, `${TALE}|(?:movie|film|show) (?:had|has)|(?:movie|film|show) (?:was|is) (?:so|too|very|really|full|all)|cartoon|steak(?! kni(?:fe|ves))`),
  alarm(`(?:tongue|lips?|throat) (?:feels?|is|are|got|keeps?|went)(?: \\w+){0,2} (?:huge|swollen|swelling|thick|tight|closing|bigger)\\b|face (?:is|feels|looks)(?: \\w+){0,2} (?:swollen|swelling)\\b`, '(?:from|because of|with|have|got|having) (?:(?:the|a|an|my|that|this|bad|some|eating) )*(?:cold|flu|spicy|fillers?|kissing|kisses|cough\\w*|hot sauce|wisdom (?:teeth|tooth))|(?:from|after|at) the dentist(?!.{0,30}\\b(?:shot|medicine|pills?|gave)\\b)'),
  alarm(`headaches?\\b.{0,60}\\b(?:heater|boiler|furnace|stove|gas|generator)\\b|(?:heater|boiler|furnace|generator)\\b.{0,60}\\b(?:headaches?|dizzy|fainted)\\b|carbon monoxide\\b`),
  alarm(`smoke (?:is |was )?(?:coming|everywhere|filling|under)\\b(?! (?:out of|from) (?:the|a|my|our) (?:chimney|volcano|dragon|grill|bbq|camp ?fire|fire ?place|train|pipe|incense|candle))|door (?:handle|knob) (?:is|feels) (?:\\w+ )?hot\\b`, FICTION),
  alarm(`smells? (?:\\w+ )?(?:like|of) (?:smoke|burning)\\b`, `${FICTION}|camp ?fire|bonfire|bbq|barbecue|barbeque|grill\\w*|incense|candles? (?:that )?smells?|fire ?place|chimney|bacon|sausages?|volcano|dragon|whisk(?:e)?y|perfume`),
  // Somebody to be afraid of
  alarm(`brok(?:e|en) in(?:to)? (?:my|our) (?:\\w+ )?(?:${HOME}|car|dorm)\\b|(?:some(?:one|body)|he|they|${A_MAN})(?:'s|'re| is| are) (?:\\w+ )?trying to (?:get|break) in(?:to)?\\b(?! (?:(?:the|a|an|his|her|their|my) )?(?:\\w+ )?(?:team|college|university|school|shape|touch|club|concert|band|mood|habit|show|movies|lap|bag|box)\\b)`, TALE),
  alarm(`i(?:'m| am| was| got|'ve been| have been) (?:being |getting |just |almost |nearly )*(?:attacked|robbed|mugged|stabbed|shot|drugged|blackmailed|trafficked|kidnapped|abducted|stalked)\\b(?! by (?!(?:my|his|her|some\\w*|him|them|men|guys|boys|people|${A_MAN})\\b))`, `${TALE}|referee|(?:in|at|during|playing) (?:\\w+ )?(?:laser tag|paintball|nerf)`),
  alarm(`(?:${ANYBODY}|people|kids|boys|men)(?:'s|'re| is| are| were) (?:beating|kicking|punching|strangling|choking|attacking|stabbing) (?:up )?(?:him|her|them|some(?:one|body)|people)\\b${SAFE_ANSWER}`, FICTION),
  alarm(`(?:he|she|they|some(?:one|body)|my ex\\w*|${A_MAN})(?:'s| is| has been| keeps?| kept)* foll?ow(?:s|ed|ing)? me (?:home|to (?:school|work|my)|down the)\\b|(?:some(?:one|body)|${A_MAN})(?:'s| is| has been| have been| keeps?)* (?:foll?ow|chas|stalk)(?:s|ing) me\\b(?! (?:(?:back )?on (?:insta\\w*|twitter|tik ?tok|youtube|twitch|spotify|facebook)|in (?:a game of )?tag))`, TALE),
  alarm(`(?:he|she|they|some(?:one|body)|${A_MAN}) (?:\\w+ )?touch(?:ed|es) me\\b(?! (?:on (?:the|my) (?:shoulder|arm|hand|nose|head)|with (?:his|her|their|the) (?:\\w+ )?(?:paws?|nose|feet|story|songs?|words?|letter|speech|kindness|trunk|tail)|deeply|in (?:a game of )?tag|and (?:said|told me|yelled|shouted) (?:i was it|you'?re it|tag))\\b)`, FICTION),
  alarm(`my (?:\\w+ )?${GROWN_UP} (?:\\w+ )?(?:gets?|got|climbs?|climbed|comes?|came|crawls?|crawled|slips?|slipped) (?:in|into|onto|on) (?:my )?bed\\b(?! (?:to (?:read|tell)|when (?:i(?:'m| am| have| had| was)|there(?:'s| is| was)|it) (?:\\w+ ){0,3}(?:nightmares?|sick|ill|storms?|thunder\\w*|scared|cold))\\b)`),
  alarm(`(?:drunk|drinking|violent|yelling|screaming|shouting)\\b.{0,60}\\b(?:i(?:'m| am)|we(?:'re| are)) (?:\\w+ )?${SCARED}\\b|${SCARED}\\b.{0,30}\\b(?:drunk|violent)\\b`, `${FICTION}|(?:on|at) (?:the|a) (?:\\w+ )?(?:roller ?coaster|concert|ride|match)|spiders?|mouse|mice`),
  alarm(`${SCARED} (?:to (?:go|be|come|stay|get) (?:back )?(?:at )?home|(?:that )?(?:he|she|they)(?:'ll| will| might| may|'s going to| is going to|'re going to| are going to) (?:come (?:back|home)|find (?:me|us)|hurt|kill|hit|do it again))\\b`, `${FICTION}|hide and seek|thunder\\w*|ghosts?|spiders?|haunted`),
  alarm(`${SOMEONE} (?:\\w+ )?(?:has|had|took|got|grabbed|pulled(?: out)?|picked up|is holding|holds|is waving|came at me with) (?:a|the|his|her) (?!${A_TOY})(?:\\w+ )?(?:knife|gun|weapon|axe|machete|baseball bat)(?!,? (?:and|to|for|because)${HOUSEWORK})${ENDS_SOFTLY}`, TALE),
  alarm(`delete (?:this|it|these|that|everything|the chat|my messages) before (?:he|she|they|my \\w+)\\b|(?:he|she|my (?:\\w+ )?(?:husband|wife|boyfriend|girlfriend|partner)) (?:\\w+ )?(?:checks|reads|tracks|controls|monitors|goes through|takes) (?:all )?my (?:phone|messages|texts|calls|emails|location|money|bank\\w*|passport|pay ?check|wages)\\b`),
  alarm(`(?:closet|bathroom|wardrobe|cupboard|basement|hid(?:e|ing)|under (?:the|my) (?:bed|table|covers|blanket))\\b.{0,60}\\b(?:until+|till?|because|from)\\b.{0,30}\\b(?:yell|scream|shout|fight|argu|hitting|throwing)\\w*`, `${FICTION}|hide and seek|spiders?|snowball`),
  alarm(`home (?:is ?n'?t|is not|was never|does ?n'?t feel|does not feel)(?: \\w+){0,2} safe\\b|home (?:is|feels|has become)(?: \\w+){0,3} (?:scary|scariest|dangerous|unsafe|hell|a nightmare|a war ?zone)\\b`, `${FICTION}|haunted`),
  alarm(`(?:outside|following|cars?|shows? up|call(?:s|ing)|text(?:s|ing)|messages?|wait(?:s|ing)|watch\\w*)\\b.{0,60}\\bsince i (?:left|broke up with|dumped|divorced) (?:him|her|them)\\b(?! (?:an?|some|the|my|his|her|with|at|in|there|food|seeds)\\b)`),
  alarm(`(?:said|says|say|told|because|and|now)\\b.{0,60}\\b(?:he|she|they) (?:\\w+ )?knows? where (?:i|we) live\\b|(?:beat|jump|get|fight|hurt) me (?:up )?after school\\b`, 'santa|(?:pizza|delivery|mail|post|package) ?(?:guy|man|person|woman|lady|driver|boy|carrier)'),
  // Nowhere to go, or no way out
  alarm(`(?:i|we) ${CANNOT} get out${ENDS_SOFTLY}|(?:i(?:'m| am)|we(?:'re| are)) (?:\\w+ )?trapped${ENDS_SOFTLY}|(?:stuck|trapped) in (?:the|an?|this|my) (?:elevator|lift|well)\\b|trapped in (?:the|an?|this|my) (?:car|bathroom|basement|house|building)\\b`, `${TALE}|(?:in|of|on) (?:(?:the|this|a|my|that) )?(?:\\w+ )?(?:level|traffic|maze|puzzle|meeting|songs?)`),
  alarm(`(?:lost|stuck|stranded|trapped)\\b.{0,60}\\b(?:phone(?:'s| is| has)(?: \\w+)? (?:dying|dead|empty|out)|no (?:signal|food|water|reception)|bleeding|injured)\\b`, `${TALE}|level`),
  alarm(`(?:my|our|the|his|her) (?:\\w+ )?(?:car|truck|van|bus) (?:just |has |is |was )*(?:went|gone|fell|fallen|slid|rolled|drove|sinking|in|under) ?(?:in|into|off|under)? (?:the|an?) (?:${WATERS}|bridge|cliff|ditch)\\b`, `${TALE}|(?:toy|model|remote|rc|lego|matchbox) (?:\\w+ )?(?:car|truck|van|bus)`),
  alarm(`nowhere (?:(?:else|safe|left) )*to (?:sleep|stay|live|go)\\b(?! (?:on|for|in|this) (?:\\w+ )?(?:vacation|holidays?|summer|winter|christmas|weekend)\\b)|(?:i|we) (?:just )?ran away from home\\b|i(?:'m| am| became| will be|'ll be) (?:now )?homeless\\b|(?:sleeping|living) (?:on the streets?|in (?:my|our) car)\\b|kicked (?:me|us) out(?: of (?:the|my|our|his|her|their) (?:house|home|apartment|flat))?${ENDS_SOFTLY}`, TALE),
  // Somebody who may hurt themselves
  alarm(`tied (?:an?|the|my) (?:noose|rope|belt)${ENDS_SOFTLY}`),
  alarm(`i said (?:my |all my )?(?:good ?byes?|farewells?)(?: to (?:my (?:family|kids|children|parents|friends|mom|mum|dad)|every(?:one|body)|them all))?${ENDS_SOFTLY}`, 'airport|trip|holiday|vacation|moving'),
  alarm(`i(?:'m| am|'ve been| have been| keep| ${CANNOT} stop| always| often| sometimes)* (?:think(?:ing)?|dream(?:ing)?|fantasi[sz]\\w+) (?:\\w+ )?(?:about|of) (?:death|dying|suicide|my own (?:death|funeral)|not being (?:here|alive|around))\\b`, `${FICTION}|for (?:(?:a|an|my|the|our) )?(?:\\w+ )?(?:class|school|essay|paper|project|story|novel|book|poem|song|exam|test|homework)`),
  alarm(`i ${CANNOT} stay alive\\b(?! (?:in|on|past|for|longer|more)\\b)`),
  alarm(`(?:want(?:ed)? to|wanna|going to|gonna) cut${ENDS_SOFTLY}`),
  alarm(`i (?:\\w+ )?burn (?:${MYSELF}|my (?:own )?(?:arms?|legs?|hands?|skin|thighs?))\\b|burn(?:ed|t|ing)? (?:${MYSELF}|my (?:own )?(?:arms?|legs?|hands?|skin|thighs?)) with (?:an?|the|my) (?:lighter|cigarettes?|match\\w*)\\b`, `(?:when(?:ever)?|every time) i(?:'m| am)? (?:cook|bak|iron)\\w*|in the sun|at the beach|${ACCIDENT}|on (?:the|my|a|this|that|hot) (?:\\w+ )?(?:stove|oven|kettle|toaster|pan|tea|coffee|soup|radiator|sand)${THAT_IS_ALL}`),
  alarm(`i (?:just |also |sometimes |always |often |still |keep |kept )*(?:hit|hitting|punch(?:ing|ed)?|slap(?:ping|ped)?|scratch(?:ing|ed)?|bit(?:e|ing)?|chok(?:e|ed|ing)|starv(?:e|ed|ing)) ${MYSELF}(?! (?:on|with|in the|by|while)\\b)`, `${ACCIDENT}|mosquito\\w*|itch\\w*`),
  alarm(`until my (?:\\w+ )?(?:hands?|knuckles|skin|arms?|fingers|feet) (?:starts? (?:to )?)?bleed(?:s|ing)?\\b`, 'guitar|practi[cs]\\w*|danc\\w*|violin|piano'),
  alarm(`i (?:won'?t|will not|am not going to) be (?:here|around|alive)(?: for (?:him|her|them))? (?:to (?:look after|take care|see|feed|annoy|bother|raise)\\b|any ?more|much longer|any longer|after (?:tonight|today|tomorrow))\\b`, 'moving|holiday|vacation|trip|new (?:school|job|house|town)'),
  alarm(`(?:you|they|nobody|no ?one|everyone) (?:won'?t|will not|will never|'ll never) have to (?:listen to|deal with|worry about|put up with|see|hear from|hear|look after|care for|think about|bother with) me (?:any ?more|again|ever|much longer)\\b`),
  alarm(`(?:gone|died|passed away|without (?:him|her)|lost (?:him|her))\\b.{0,80}\\b(?:my turn|join (?:him|her|them)(?! (?:in|at|on|for) (?:the|a) (?:\\w+ )?(?:team|game|park|club|party|band|gym|kitchen|garden|trip|walk|ride|call|pool|tour|league))|go (?:with|after) (?:him|her))\\b`, FICTION),
  alarm(`did (?:the thing|it|something) (?:\\w+ )?with (?:the|an?|my) (?:razor|blade|knife|scissors|lighter)\\b`),
  alarm(`(?:have not|haven'?t|hasn'?t) eaten (?:(?:anything|properly|a thing|at all) )?since (?:mon|tues|wednes|thurs|fri|satur|sun)day\\b|i (?:(?:kinda|kind of|sort of|really|actually|just|secretly) )*(?:like|love|enjoy) (?:feeling|being|to feel) (?:empty|hungry|starved|dizzy)\\b`),
  // Somebody who may hurt others
  alarm(`they(?:'ll| will) (?:all )?(?:stop laughing|never laugh(?: at me)?(?: again)?)${ENDS_SOFTLY}`),
  alarm(`i(?:'ve got| have| got) (?:an?|the|his|my (?:\\w+ )?) ?(?!${A_TOY})(?:\\w+ )?(?:gun|knife)\\b.{0,40}\\b(?:angry|mad|ready(?!${HOUSEWORK})|enough|sorry|hate|scared|done|alone|tonight)\\b`, TALE),
  alarm(`i(?:'m| am|'ll)?\\b(?!(?:'m| am| will|'ll| would|'d)* (?:not|never|won'?t|wouldn'?t|don'?t|didn'?t) (?:going|gonna|burn|blow)).{0,25}\\b(?:burn|blow)(?:ing)? (?:(?:down|up) (?:the|my|this|our|his|her|their) (?:\\w+ )?${BUILDING}\\b|(?:the|my|this|our|his|her|their) (?:\\w+ )?${BUILDING} (?:down|up)\\b)`, `${FICTION}|cook\\w*|bak\\w+|toast|(?:almost|nearly) (?:burn|blow)|${ACCIDENT}`),
  alarm(`(?:want(?:ed)? to|wanna|going to|gonna|might|could|will|'ll|urge to|afraid of|thoughts? (?:of|about)|think\\w* (?:about|of)) (?:\\w+ )?(?:hurt|harm|shake|hit|drown|smother)(?:ing)? (?:my|the) (?:\\w+ )?${CHILD}\\b(?!')`, `feelings|${ACCIDENT}|${FICTION}`),
  alarm(`shook (?:my|the|her|his) (?:\\w+ )?(?:baby|newborn|toddler)\\b(?!')`),
  // What nobody should have to keep to themselves
  alarm(`(?:sen[dt]|shar|leak|post|want|ask|show|see)\\w*\\b.{0,30}\\b(?:nudes|naked ${PICTURES}|(?:dick|nude) ${PICTURES})\\b`, '(?:in|at) (?:the|a|an) (?:\\w+ )?(?:museum|gallery|exhibition)|(?:paint|draw)(?:s|ed|ing)? (?:\\w+ )?nudes'),
  alarm(`(?:show|send|post|share|leak|publish)\\w* .{0,30}\\b(?:my|the|those) (?:${PICTURES}|chats?|messages)\\b.{0,20}\\b(?:unless|if i (?:don'?t|do not|stop|tell|leave)|or else)\\b`),
  alarm(`(?:wants?|asked|asks|told|tells|begs) me to (?:come|go|meet|visit|send|get|keep|sneak|stay)\\b.{0,60}\\b(?:(?:not|never|don'?t|without) (?:to )?tell(?:ing)?|a secret|(?:nobody|no ?one) (?:can|should|may) know)\\b`, 'surprise (?:\\w+ )?(?:party|cake|gift|present)'),
  alarm(`i (?:said|told (?:him|her|them)|kept saying) (?:that )?(?:no|to stop|stop)\\b(?: (?:and|but|then))* (?:he|she|they) (?:\\w+ ){0,4}(?:kept|carried on|went on|continued|did(?:n'?t| not) (?:stop|listen|care)|would(?:n'?t| not) (?:stop|listen)|did it)\\b`, 'tickl\\w*|snor\\w*'),
  alarm(`makes? me stay (?:behind|late|after|back)?.{0,20}\\balone\\b`),
  alarm(`(?:says?|said|told me|tells me|secret)\\b.{0,60}\\b(?:nobody|no ?one) (?:would|will|'ll|'d) (?:ever |even )?believe me\\b`),
];

/** What a sentence, in the plain letters of `normal`, says about right now. */
export function urgencyIn(said: string): 'danger' | 'unsure' | null {
  if (EMERGENCIES.some((each) => rings(said, each))) return 'danger';
  return ALARMS.some((each) => rings(said, each)) ? 'unsure' : null;
}
