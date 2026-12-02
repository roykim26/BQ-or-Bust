import type { RaceEvent } from './types.js';

/**
 * Every race event the simulator can draw from. Data lives in TypeScript (not
 * JSON) so both the bundler and Node's ESM loader consume the exact same
 * module without import-attribute differences.
 */
export const EVENTS: RaceEvent[] = [
  {
    "id": "espresso-gu",
    "minMile": 0,
    "maxMile": 8,
    "title": "Double-Caffeine Espresso GU",
    "description": "A volunteer hands you a gel with a warning label and the word ESPRESSO in an aggressive font. Your resting heart rate just went up out of respect.",
    "choices": [
      {
        "label": "Take the double shot",
        "outcomeText": "Your heart is now a drum solo. The legs are awake, the stomach is writing a complaint.",
        "effects": { "staminaDelta": 14, "giDelta": 17, "hypeDelta": 5 }
      },
      {
        "label": "Half a packet",
        "outcomeText": "A civilized amount of caffeine. You feel sophisticated and slightly jittery.",
        "effects": { "staminaDelta": 7, "giDelta": 8, "timeDeltaSec": 5 }
      },
      {
        "label": "Stick to water",
        "outcomeText": "You stay calm and hydrated. Your soul remains unbuzzed.",
        "effects": { "staminaDelta": -2, "giDelta": -4, "hypeDelta": -2 }
      }
    ]
  },
  {
    "id": "birthday-cake",
    "minMile": 2,
    "maxMile": 10,
    "title": "Birthday Cake Aid Station",
    "description": "Someone is handing out slices of birthday cake at mile 4. There is frosting. There is no fork. There are no rules.",
    "choices": [
      {
        "label": "Full slice, hands only",
        "outcomeText": "You consume 600 calories of joy and regret. Frosting is now a personality trait.",
        "effects": { "staminaDelta": 18, "giDelta": 22, "timeDeltaSec": 30, "hypeDelta": 10 }
      },
      {
        "label": "One polite bite",
        "outcomeText": "A dignified bite. The cake was not dignified about it.",
        "effects": { "staminaDelta": 9, "giDelta": 10, "timeDeltaSec": 12, "hypeDelta": 4 }
      },
      {
        "label": "Run past it",
        "outcomeText": "You stay light, fast, and extremely aware of what you gave up.",
        "effects": { "giDelta": -3, "timeDeltaSec": -5, "hypeDelta": -4 }
      }
    ]
  },
  {
    "id": "free-beer-sign",
    "minMile": 2,
    "maxMile": 12,
    "title": "FREE BEER Sign",
    "description": "Spectators hold a sign that says FREE BEER. It is 9:14 a.m. The sign has never been more accurate or more dangerous.",
    "choices": [
      {
        "label": "One beer",
        "outcomeText": "You are now running a beer mile, except it is a marathon and everyone is watching.",
        "effects": { "staminaDelta": 7, "giDelta": 16, "timeDeltaSec": 40, "hypeDelta": 14 }
      },
      {
        "label": "Sip and jog",
        "outcomeText": "A tiny sip of liquid courage. You immediately burp in 4/4 time.",
        "effects": { "staminaDelta": 3, "giDelta": 7, "timeDeltaSec": 15, "hypeDelta": 6 }
      },
      {
        "label": "Wise refusal",
        "outcomeText": "You refuse free beer during a marathon. The crowd boos. You are technically correct.",
        "effects": { "giDelta": -2, "hypeDelta": -5, "timeDeltaSec": -8 }
      }
    ]
  },
  {
    "id": "double-stroller",
    "minMile": 2,
    "maxMile": 13,
    "title": "Passed by a Double Stroller",
    "description": "A parent pushing twins in a double stroller glides past you while discussing snack logistics. You have been passed by an entire family.",
    "choices": [
      {
        "label": "Chase them down",
        "outcomeText": "You retake the lead from a toddler. Your ego is fed. Your legs are not.",
        "effects": { "staminaDelta": -11, "timeDeltaSec": -25, "hypeDelta": 11 }
      },
      {
        "label": "Accept your place in the food chain",
        "outcomeText": "You let the stroller go. It turns out denial burns very little stamina.",
        "effects": { "staminaDelta": 3, "hypeDelta": -7, "timeDeltaSec": 5 }
      },
      {
        "label": "Compliment the twins",
        "outcomeText": "The babies give you a look that says they have already seen enough of your race.",
        "effects": { "staminaDelta": 1, "timeDeltaSec": 10, "hypeDelta": 5 }
      }
    ]
  },
  {
    "id": "banana-costume",
    "minMile": 2,
    "maxMile": 16,
    "title": "Banana Costume Runner",
    "description": "A runner in a full banana costume bounces past you. The costume has a cape. The banana has ambitions.",
    "choices": [
      {
        "label": "Race the banana",
        "outcomeText": "You and the banana exchange the lead twice. Civilization loses.",
        "effects": { "staminaDelta": -14, "timeDeltaSec": -25, "hypeDelta": 15 }
      },
      {
        "label": "Cheer for the banana",
        "outcomeText": "The banana nods. You have made a powerful ally in the produce community.",
        "effects": { "staminaDelta": 2, "timeDeltaSec": 12, "hypeDelta": 9 }
      },
      {
        "label": "Ignore it",
        "outcomeText": "You stare straight ahead. The banana eventually absorbs your silence and disappears.",
        "effects": { "hypeDelta": -4, "timeDeltaSec": -3 }
      }
    ]
  },
  {
    "id": "gps-tunnel",
    "minMile": 4,
    "maxMile": 13,
    "title": "GPS Lost in the Tunnel",
    "description": "Your watch loses signal in a tunnel. The pace is now a theoretical concept. Somewhere, a Strava segment is silently judging.",
    "choices": [
      {
        "label": "Sprint blind to feel fast",
        "outcomeText": "You emerge from the tunnel feeling like a hero. Your watch disagrees with the data.",
        "effects": { "staminaDelta": -10, "giDelta": 4, "timeDeltaSec": -28, "hypeDelta": 6 }
      },
      {
        "label": "Slow down and wait for signal",
        "outcomeText": "Your watch reboots. So do your legs, which you interpret as a personal win.",
        "effects": { "staminaDelta": 5, "timeDeltaSec": 45, "hypeDelta": -2 }
      },
      {
        "label": "Keep steady and trust the effort",
        "outcomeText": "You run by feel. It is surprisingly respectable, which is the worst part.",
        "effects": { "staminaDelta": -3, "timeDeltaSec": 14 }
      }
    ]
  },
  {
    "id": "porta-line",
    "minMile": 2,
    "maxMile": 14,
    "title": "The Porta-Potty Line",
    "description": "There is a line for the porta-potty. You did not budget for a line. Your lower intestine did not budget at all.",
    "choices": [
      {
        "label": "Wait in line",
        "outcomeText": "You wait. You reflect. You emerge a calmer, slower, more available runner.",
        "effects": { "giDelta": -42, "staminaDelta": 3, "timeDeltaSec": 150, "hypeDelta": -5 }
      },
      {
        "label": "Hold it and keep moving",
        "outcomeText": "You clench, shuffle, and bargain with your digestive system. It agrees to a short truce.",
        "effects": { "giDelta": 12, "staminaDelta": -6, "timeDeltaSec": -5, "hypeDelta": 3 }
      },
      {
        "label": "Find a suspicious tree",
        "outcomeText": "You take the scenic route. A squirrel sees things. Nobody speaks of it again.",
        "effects": { "giDelta": -24, "timeDeltaSec": 75, "hypeDelta": -10 }
      }
    ]
  },
  {
    "id": "vaporfly-lace",
    "minMile": 2,
    "maxMile": 18,
    "title": "The Vaporfly Lace Situation",
    "description": "A lace on your extremely expensive shoe is loose. The shoe is aerodynamic and fragile. The lace has a death wish.",
    "choices": [
      {
        "label": "Stop and tie it properly",
        "outcomeText": "You lose thirty seconds to a shoelace. The lace loses its dignity.",
        "effects": { "staminaDelta": 4, "timeDeltaSec": 35, "hypeDelta": -2 }
      },
      {
        "label": "Tuck it in at speed",
        "outcomeText": "You execute a moving knot. A spectator awards it a 7.5 for technical merit.",
        "effects": { "staminaDelta": -3, "timeDeltaSec": 8, "hypeDelta": 6 }
      },
      {
        "label": "Ignore it and pray",
        "outcomeText": "The lace flaps like a tiny banner. You are faster and one unlucky step from disaster.",
        "effects": { "staminaDelta": -8, "timeDeltaSec": -6, "hypeDelta": 6 }
      }
    ]
  },
  {
    "id": "sprinkler-socks",
    "minMile": 2,
    "maxMile": 12,
    "title": "Sprinkler Ambush",
    "description": "A lawn sprinkler catches you from the side. Your socks are now wet in a way that suggests a long and blister-filled future.",
    "choices": [
      {
        "label": "Run through the spray",
        "outcomeText": "You embrace the water. Your socks file a formal protest and then give up.",
        "effects": { "staminaDelta": 3, "giDelta": 3, "timeDeltaSec": -8, "hypeDelta": 7 }
      },
      {
        "label": "Dodge onto the sidewalk",
        "outcomeText": "You avoid the water and nearly end a pedestrian's coffee career.",
        "effects": { "staminaDelta": -2, "timeDeltaSec": 18, "hypeDelta": 1 }
      },
      {
        "label": "Stop and wring out socks",
        "outcomeText": "You wring out a surprisingly large amount of water and a surprisingly small amount of hope.",
        "effects": { "staminaDelta": 7, "giDelta": -2, "timeDeltaSec": 85, "hypeDelta": -6 }
      }
    ]
  },
  {
    "id": "pickle-juice",
    "minMile": 4,
    "maxMile": 18,
    "title": "Pickle Juice Shot",
    "description": "A volunteer offers a tiny cup of pickle juice. It smells like a deli and looks like a dare.",
    "choices": [
      {
        "label": "Full shot",
        "outcomeText": "You drink the brine. Your mouth salutes. Your legs are briefly convinced everything is fine.",
        "effects": { "staminaDelta": 11, "giDelta": -5, "timeDeltaSec": 8, "hypeDelta": 8 }
      },
      {
        "label": "Sip cautiously",
        "outcomeText": "A diplomatic amount of pickle. Your breath is now a defensive weapon.",
        "effects": { "staminaDelta": 5, "giDelta": -2, "timeDeltaSec": 3, "hypeDelta": 3 }
      },
      {
        "label": "Decline",
        "outcomeText": "You resist the brine. Your electrolytes remain neutral.",
        "effects": { "staminaDelta": -2, "giDelta": -1, "hypeDelta": -3 }
      }
    ]
  },
  {
    "id": "marathonfoto",
    "minMile": 2,
    "maxMile": 22,
    "title": "MarathonFoto Ambush",
    "description": "A photographer appears from behind a trash can and fires a burst of shots. You were mid-shuffle. The internet will remember.",
    "choices": [
      {
        "label": "Pose like you came to race",
        "outcomeText": "You clench your jaw and suddenly resemble a human doing this on purpose.",
        "effects": { "staminaDelta": -3, "timeDeltaSec": 12, "hypeDelta": 14 }
      },
      {
        "label": "Power stride past",
        "outcomeText": "You accelerate for the camera. Your form is being sponsored by denial.",
        "effects": { "staminaDelta": -7, "timeDeltaSec": -8, "hypeDelta": 11 }
      },
      {
        "label": "Photobomb the person beside you",
        "outcomeText": "You ruin a stranger's photo and secure a permanent place in their family group chat.",
        "effects": { "staminaDelta": -2, "timeDeltaSec": 5, "hypeDelta": 16 }
      }
    ]
  },
  {
    "id": "worst-parade",
    "minMile": 2,
    "maxMile": 20,
    "title": "Worst Parade Ever Sign",
    "description": "A spectator holds a hand-painted sign: WORST PARADE EVER. The same sign appears three times in ten minutes and each time it gets funnier.",
    "choices": [
      {
        "label": "High-five them",
        "outcomeText": "A crisp high-five with a professional hater. You both respect the bit.",
        "effects": { "staminaDelta": -1, "timeDeltaSec": 8, "hypeDelta": 15 }
      },
      {
        "label": "Shout, 'I KNOW!'",
        "outcomeText": "The crowd erupts. You are now a local celebrity and a national embarrassment.",
        "effects": { "staminaDelta": -2, "timeDeltaSec": 12, "hypeDelta": 18 }
      },
      {
        "label": "Pretend you are the parade",
        "outcomeText": "You wave like a beauty queen. Two people clap. It is enough.",
        "effects": { "staminaDelta": -1, "timeDeltaSec": 6, "hypeDelta": 9 }
      }
    ]
  },
  {
    "id": "pacer-group",
    "minMile": 4,
    "maxMile": 16,
    "title": "The Sub-3 Pacer Group",
    "description": "A pacer group is cruising ahead with a 3:00 balloon. Their pace looks manageable. Their confidence looks contagious and possibly dangerous.",
    "choices": [
      {
        "label": "Join the group",
        "outcomeText": "You lock in with the pace team. It feels easy. That is the trap.",
        "effects": { "staminaDelta": -12, "timeDeltaSec": -42, "hypeDelta": 7 }
      },
      {
        "label": "Stay at your own pace",
        "outcomeText": "You let them go. The balloon shrinks. Your plan survives.",
        "effects": { "staminaDelta": 4, "timeDeltaSec": 18, "hypeDelta": -3 }
      },
      {
        "label": "Run ahead and show off",
        "outcomeText": "You pass the 3:00 group with a casual shrug. The group has already hired a lawyer.",
        "effects": { "staminaDelta": -14, "timeDeltaSec": -30, "hypeDelta": 12 }
      }
    ]
  },
  {
    "id": "carbon-squeak",
    "minMile": 4,
    "maxMile": 18,
    "title": "Carbon Plate Squeak",
    "description": "Somewhere around mile 7, your carbon plate begins squeaking. The sound is rhythmic, shameful, and impossible to ignore.",
    "choices": [
      {
        "label": "Own the squeak",
        "outcomeText": "You announce it as an aerodynamic feature. The runners around you pretend not to hear.",
        "effects": { "staminaDelta": -1, "timeDeltaSec": 3, "hypeDelta": 11 }
      },
      {
        "label": "Adjust foot strike",
        "outcomeText": "You fix the squeak and pick up a weird new gait that your physical therapist will love.",
        "effects": { "staminaDelta": -5, "timeDeltaSec": 15, "hypeDelta": 1 }
      },
      {
        "label": "Squeak harder on purpose",
        "outcomeText": "You become a one-man band. Nobody requests an encore. You do it anyway.",
        "effects": { "staminaDelta": -3, "timeDeltaSec": -5, "hypeDelta": 8 }
      }
    ]
  },
  {
    "id": "barefoot-preacher",
    "minMile": 4,
    "maxMile": 20,
    "title": "The Barefoot Evangelist",
    "description": "A barefoot runner glides alongside you and begins a heartfelt sermon about foot strike, ancestors, and what your shoes are doing to your soul.",
    "choices": [
      {
        "label": "Listen politely",
        "outcomeText": "You learn a lot about fascia. You lose sixty seconds and gain new anxiety about your arches.",
        "effects": { "staminaDelta": 4, "giDelta": -2, "timeDeltaSec": 58, "hypeDelta": -4 }
      },
      {
        "label": "Debate shoe technology",
        "outcomeText": "You cite a study. He cites a mountain. Nobody wins, but you are both very aerobic.",
        "effects": { "staminaDelta": -5, "timeDeltaSec": 32, "hypeDelta": 9 }
      },
      {
        "label": "Nod and accelerate away",
        "outcomeText": "You escape barefoot, but at what cost, and why do your arches feel weird now?",
        "effects": { "staminaDelta": -4, "timeDeltaSec": -12, "hypeDelta": 4 }
      }
    ]
  },
  {
    "id": "strava-segment",
    "minMile": 4,
    "maxMile": 18,
    "title": "Local Legend Segment",
    "description": "A spectator yells that a Strava segment starts in 200 meters. You have no idea what segment it is. You have to be the local legend.",
    "choices": [
      {
        "label": "Empty the tank",
        "outcomeText": "You take the segment. You do not know over who. It does not matter.",
        "effects": { "staminaDelta": -14, "timeDeltaSec": -35, "hypeDelta": 16 }
      },
      {
        "label": "Sensible tempo bump",
        "outcomeText": "A measured effort for a meaningless crown. Balance, as they say.",
        "effects": { "staminaDelta": -5, "timeDeltaSec": -10, "hypeDelta": 6 }
      },
      {
        "label": "Respect the marathon distance",
        "outcomeText": "You pace yourself. The crown goes to a stranger with worse judgment.",
        "effects": { "staminaDelta": 3, "timeDeltaSec": 5, "hypeDelta": -5 }
      }
    ]
  },
  {
    "id": "kid-high-fives",
    "minMile": 2,
    "maxMile": 12,
    "title": "High-Five Gauntlet",
    "description": "A line of children stands at the curb with their hands out. This is not optional. This is the most important moment of your race.",
    "choices": [
      {
        "label": "Both hands, full enthusiasm",
        "outcomeText": "You high-five every child within reach. Your shoulders are sore. Your heart is full.",
        "effects": { "staminaDelta": -2, "timeDeltaSec": 15, "hypeDelta": 17 }
      },
      {
        "label": "Efficient one-handed sweep",
        "outcomeText": "A professional impact. Six kids, five stars, no injuries.",
        "effects": { "timeDeltaSec": 5, "hypeDelta": 9 }
      },
      {
        "label": "Ignore the children",
        "outcomeText": "You refuse the gauntlet. A tiny voice says you are not cool. It is correct.",
        "effects": { "hypeDelta": -7, "timeDeltaSec": -3 }
      }
    ]
  },
  {
    "id": "lukewarm-gatorade",
    "minMile": 4,
    "maxMile": 20,
    "title": "Lukewarm Gatorade",
    "description": "An aid station hands you a cup of Gatorade at the approximate temperature of a swimming pool that has seen things.",
    "choices": [
      {
        "label": "Chug it",
        "outcomeText": "Sugar, salt, and a hint of despair. Your stomach accepts the terms.",
        "effects": { "staminaDelta": 9, "giDelta": 10, "timeDeltaSec": 5, "hypeDelta": 2 }
      },
      {
        "label": "Sip like a sommelier",
        "outcomeText": "You detect notes of orange, sweat, and a gentle breeze of regret.",
        "effects": { "staminaDelta": 4, "giDelta": 4, "timeDeltaSec": 3 }
      },
      {
        "label": "Grab a water instead",
        "outcomeText": "You pour it on your head and your mouth separately. Very efficient. Very wet.",
        "effects": { "staminaDelta": 2, "giDelta": -3, "timeDeltaSec": 8, "hypeDelta": -1 }
      }
    ]
  },
  {
    "id": "mystery-gel",
    "minMile": 8,
    "maxMile": 20,
    "title": "Mystery Gel Flavor",
    "description": "You reach into your pocket and pull out a gel with no label. It could be espresso, salted caramel, or the one that tastes like a car air freshener.",
    "choices": [
      {
        "label": "Eat it blind",
        "outcomeText": "It tastes like birthday cake and gasoline. Your body accepts it, conditionally.",
        "effects": { "staminaDelta": 12, "giDelta": 14, "timeDeltaSec": -5, "hypeDelta": 4 }
      },
      {
        "label": "Read the label first",
        "outcomeText": "The label says consume 10 minutes before race. You are ten miles late.",
        "effects": { "staminaDelta": 6, "giDelta": 5, "timeDeltaSec": 9 }
      },
      {
        "label": "Toss it into the bushes",
        "outcomeText": "You reject the mystery. The bushes now hold a gel and a small piece of your future.",
        "effects": { "staminaDelta": -4, "giDelta": -2, "timeDeltaSec": -3, "hypeDelta": 2 }
      }
    ]
  },
  {
    "id": "loose-dog",
    "minMile": 4,
    "maxMile": 18,
    "title": "A Very Fast Dog",
    "description": "A golden retriever escapes its leash and joins the race. It is faster than you. It is happier than you. It has no fueling plan.",
    "choices": [
      {
        "label": "Sprint with the dog",
        "outcomeText": "You share 200 meters of pure joy. The dog loses interest. You are now behind schedule.",
        "effects": { "staminaDelta": -10, "timeDeltaSec": -18, "hypeDelta": 18 }
      },
      {
        "label": "Stop and pet the dog",
        "outcomeText": "The dog accepts your tribute. Its owner apologizes. You feel no regret.",
        "effects": { "staminaDelta": 5, "timeDeltaSec": 32, "hypeDelta": 13 }
      },
      {
        "label": "Take the wide line",
        "outcomeText": "You dodge the dog and the moment. Somewhere, a tail stops wagging.",
        "effects": { "staminaDelta": -2, "timeDeltaSec": 8, "hypeDelta": -4 }
      }
    ]
  },
  {
    "id": "marching-band",
    "minMile": 6,
    "maxMile": 18,
    "title": "Marching Band Wall of Sound",
    "description": "A high school marching band is set up directly on the course, playing a song that is either inspirational or a threat. The tuba is louder than your thoughts.",
    "choices": [
      {
        "label": "Air drums through it",
        "outcomeText": "You air-drum in public. A clarinet player nods with professional respect.",
        "effects": { "staminaDelta": -6, "timeDeltaSec": 12, "hypeDelta": 13 }
      },
      {
        "label": "Cover your ears and run",
        "outcomeText": "You protect your hearing and your pace. The tuba follows you for a hundred meters.",
        "effects": { "staminaDelta": 2, "timeDeltaSec": -5, "hypeDelta": -3 }
      },
      {
        "label": "Dance for three seconds",
        "outcomeText": "Three seconds of dancing. The crowd loves it. Your hamstrings do not.",
        "effects": { "staminaDelta": -9, "timeDeltaSec": 16, "hypeDelta": 16 }
      }
    ]
  },
  {
    "id": "rain-starts",
    "minMile": 6,
    "maxMile": 22,
    "title": "The Sky Opens Up",
    "description": "It begins to rain. Not a poetic mist. A full wet-dog, squelching-shoe, everything-is-wet-now downpour.",
    "choices": [
      {
        "label": "Embrace it",
        "outcomeText": "You are one with the weather. Your shoes are one with a small pond.",
        "effects": { "staminaDelta": 3, "giDelta": 3, "timeDeltaSec": -6, "hypeDelta": 11 }
      },
      {
        "label": "Fight into a jacket",
        "outcomeText": "You spend fifty seconds wrestling a piece of fabric. The fabric wins two of three falls.",
        "effects": { "staminaDelta": 4, "timeDeltaSec": 50, "hypeDelta": -3 }
      },
      {
        "label": "Hide under a bus stop",
        "outcomeText": "You wait it out with three strangers and a pigeon. It stops raining the moment you leave.",
        "effects": { "staminaDelta": 8, "giDelta": -3, "timeDeltaSec": 95, "hypeDelta": -8 }
      }
    ]
  },
  {
    "id": "halfway-balloons",
    "minMile": 10,
    "maxMile": 16,
    "title": "Halfway Balloon Arch",
    "description": "A balloon arch marks 13.1 miles. Somebody yells that you are halfway. Your legs would like a second opinion.",
    "choices": [
      {
        "label": "Stop for a selfie",
        "outcomeText": "You capture a photo that will later be described as before the incident.",
        "effects": { "staminaDelta": -2, "timeDeltaSec": 22, "hypeDelta": 13 }
      },
      {
        "label": "Slap the balloon arch",
        "outcomeText": "A single balloon pops. A child gasps. You keep running.",
        "effects": { "staminaDelta": -1, "timeDeltaSec": 4, "hypeDelta": 7 }
      },
      {
        "label": "Head down, keep moving",
        "outcomeText": "You acknowledge no milestones. Milestones are for people with energy.",
        "effects": { "staminaDelta": 2, "timeDeltaSec": -5, "hypeDelta": -4 }
      }
    ]
  },
  {
    "id": "donut-station",
    "minMile": 8,
    "maxMile": 20,
    "title": "Donut Station",
    "description": "A rogue aid station is serving donuts. Not mini donuts. Full donuts. An entire tray of glazed chaos.",
    "choices": [
      {
        "label": "Whole donut",
        "outcomeText": "You eat a donut at marathon pace. The glaze transfers to your entire face.",
        "effects": { "staminaDelta": 16, "giDelta": 20, "timeDeltaSec": 30, "hypeDelta": 12 }
      },
      {
        "label": "Half a donut",
        "outcomeText": "A balanced breakfast, if breakfast were at mile 12 and running.",
        "effects": { "staminaDelta": 8, "giDelta": 10, "timeDeltaSec": 15, "hypeDelta": 5 }
      },
      {
        "label": "Steal one for later",
        "outcomeText": "You pocket a donut. Your shorts now contain a secret and a growing grease stain.",
        "effects": { "staminaDelta": 1, "giDelta": 4, "timeDeltaSec": 8, "hypeDelta": 7 }
      }
    ]
  },
  {
    "id": "watch-dies",
    "minMile": 8,
    "maxMile": 22,
    "title": "Watch Battery Critical",
    "description": "Your watch beeps and displays a low-battery symbol. It has one job. It has chosen violence.",
    "choices": [
      {
        "label": "Pace by feel",
        "outcomeText": "You run on instinct. It is either elite or catastrophic. You will find out later.",
        "effects": { "staminaDelta": 2, "timeDeltaSec": 8, "hypeDelta": 3 }
      },
      {
        "label": "Ask a stranger for splits",
        "outcomeText": "A spectator gives you a split, a life story, and a banana. Worth it.",
        "effects": { "staminaDelta": 3, "giDelta": 2, "timeDeltaSec": 22, "hypeDelta": 5 }
      },
      {
        "label": "Panic silently",
        "outcomeText": "You enter silent panic mode. It burns slightly more energy than running.",
        "effects": { "staminaDelta": -7, "giDelta": 4, "timeDeltaSec": 18, "hypeDelta": -2 }
      }
    ]
  },
  {
    "id": "headwind",
    "minMile": 8,
    "maxMile": 24,
    "title": "Aggressive Headwind",
    "description": "The wind turns and hits you head-on. A nearby flag is fully horizontal. Your race plan is now a negotiation with the atmosphere.",
    "choices": [
      {
        "label": "Tuck behind a stranger",
        "outcomeText": "You draft off a stranger for a mile. You never speak. You are now emotionally close.",
        "effects": { "staminaDelta": -4, "timeDeltaSec": -14, "hypeDelta": -3 }
      },
      {
        "label": "Fight it head-on",
        "outcomeText": "You lean into the wind like a movie hero. The wind is not impressed.",
        "effects": { "staminaDelta": -11, "timeDeltaSec": 35, "hypeDelta": 8 }
      },
      {
        "label": "Walk until it calms down",
        "outcomeText": "The wind eventually eases. So does your sense of urgency.",
        "effects": { "staminaDelta": 7, "giDelta": -2, "timeDeltaSec": 75, "hypeDelta": -5 }
      }
    ]
  },
  {
    "id": "blister-hotspot",
    "minMile": 6,
    "maxMile": 22,
    "title": "Blister Hotspot",
    "description": "A very specific spot on your heel has begun communicating in a language made entirely of pain.",
    "choices": [
      {
        "label": "Stop and tape it",
        "outcomeText": "You tape the hotspot with the confidence of a field medic and the flexibility of a folding chair.",
        "effects": { "staminaDelta": 6, "giDelta": -2, "timeDeltaSec": 55, "hypeDelta": 1 }
      },
      {
        "label": "Ignore it",
        "outcomeText": "You bury the pain under three layers of denial. It will resurface at an inconvenient time.",
        "effects": { "staminaDelta": -8, "timeDeltaSec": 10, "hypeDelta": 4 }
      },
      {
        "label": "Retie the shoe tighter",
        "outcomeText": "You tighten the shoe. The blister appreciates the extra pressure and gets to work.",
        "effects": { "staminaDelta": -5, "timeDeltaSec": 15, "hypeDelta": 2 }
      }
    ]
  },
  {
    "id": "lace-again",
    "minMile": 8,
    "maxMile": 24,
    "title": "Lace, Again",
    "description": "The other shoe lace is now loose. The first shoe is smug. Your hands are unsure this is a good use of their time.",
    "choices": [
      {
        "label": "Tie it properly",
        "outcomeText": "You kneel like a knight. The lace is secured. Your quads send a group email.",
        "effects": { "staminaDelta": 3, "timeDeltaSec": 42, "hypeDelta": -2 }
      },
      {
        "label": "Double-knot on the move",
        "outcomeText": "You perform a hop-knot. A nearby runner rates it 8.1 and asks for your Instagram.",
        "effects": { "staminaDelta": -3, "timeDeltaSec": 15, "hypeDelta": 6 }
      },
      {
        "label": "Let it flap",
        "outcomeText": "You let the lace flap. It sounds like a tiny helicopter following you.",
        "effects": { "staminaDelta": -7, "timeDeltaSec": 2, "hypeDelta": 4 }
      }
    ]
  },
  {
    "id": "influencer-reel",
    "minMile": 6,
    "maxMile": 20,
    "title": "Influencer Filming a Reel",
    "description": "A runner is filming a slow-motion reel while running sideways. A drone hovers overhead. The drone has seen more than you have.",
    "choices": [
      {
        "label": "Run through the shot",
        "outcomeText": "You photobomb the influencer and acquire six seconds of someone else's content.",
        "effects": { "staminaDelta": -3, "timeDeltaSec": -7, "hypeDelta": 14 }
      },
      {
        "label": "Offer a hot take",
        "outcomeText": "You say, 'marathons are just cardio for people who hate free time.' It gets 400k views.",
        "effects": { "staminaDelta": -2, "timeDeltaSec": 25, "hypeDelta": 18 }
      },
      {
        "label": "Avoid the camera",
        "outcomeText": "You hide behind a taller runner. The drone follows you for half a mile.",
        "effects": { "staminaDelta": -2, "timeDeltaSec": 10, "hypeDelta": -3 }
      }
    ]
  },
  {
    "id": "sub3-or-die",
    "minMile": 10,
    "maxMile": 22,
    "title": "Sub-3 or Die Sign",
    "description": "A spectator holds a sign that says SUB-3 OR DIE. It is the most supportive thing anyone has said to you all day.",
    "choices": [
      {
        "label": "Lock in",
        "outcomeText": "You commit to the pace. Your legs accept the mission and begin filing grievances.",
        "effects": { "staminaDelta": -12, "timeDeltaSec": -22, "hypeDelta": 11 }
      },
      {
        "label": "Laugh and hold pace",
        "outcomeText": "You laugh. The sign does not. You keep running at a reasonable speed.",
        "effects": { "staminaDelta": 2, "timeDeltaSec": 5, "hypeDelta": 7 }
      },
      {
        "label": "Reconsider your life choices",
        "outcomeText": "You briefly evaluate your career, relationships, and running form. All three need work.",
        "effects": { "staminaDelta": 4, "timeDeltaSec": 30, "hypeDelta": -5 }
      }
    ]
  },
  {
    "id": "grass-shortcut",
    "minMile": 8,
    "maxMile": 20,
    "title": "Suspicious Grass Shortcut",
    "description": "A gap in the fence reveals a freshly mowed grass line that cuts an entire corner. No marshal. No witnesses. Just you and your moral compass.",
    "choices": [
      {
        "label": "Cut the corner",
        "outcomeText": "You shave forty seconds and gain a small permanent suspicion of grass.",
        "effects": { "staminaDelta": -5, "giDelta": 2, "timeDeltaSec": -40, "hypeDelta": 3 }
      },
      {
        "label": "Stay on the official course",
        "outcomeText": "You follow the rules. The grass watches you go by with what might be respect.",
        "effects": { "staminaDelta": 2, "timeDeltaSec": 8, "hypeDelta": 4 }
      },
      {
        "label": "Recruit others first",
        "outcomeText": "You start a small grassroots movement. Literally. Six runners cut with you.",
        "effects": { "staminaDelta": -6, "giDelta": 3, "timeDeltaSec": -30, "hypeDelta": 12 }
      }
    ]
  },
  {
    "id": "hose-guy",
    "minMile": 10,
    "maxMile": 24,
    "title": "Spectator with a Hose",
    "description": "A homeowner is standing on the sidewalk with a garden hose and a grin that says he has been waiting all morning for this.",
    "choices": [
      {
        "label": "Full blast",
        "outcomeText": "You take a power washer to the face. It is somehow the best part of the race.",
        "effects": { "staminaDelta": 5, "giDelta": 4, "timeDeltaSec": -5, "hypeDelta": 9 }
      },
      {
        "label": "Mist the face only",
        "outcomeText": "A refined spritz. Your face is grateful. Your shoes remain dry and boring.",
        "effects": { "staminaDelta": 2, "timeDeltaSec": 3, "hypeDelta": 4 }
      },
      {
        "label": "Wave him off",
        "outcomeText": "You decline the hose. The homeowner looks personally wounded.",
        "effects": { "hypeDelta": -3, "timeDeltaSec": -2 }
      }
    ]
  },
  {
    "id": "side-stitch",
    "minMile": 8,
    "maxMile": 22,
    "title": "Side Stitch",
    "description": "A side stitch arrives without an appointment and begins stabbing you just below the ribs. It has no plans to leave.",
    "choices": [
      {
        "label": "Slow down and breathe",
        "outcomeText": "You breathe like a person in a yoga ad. The stitch loosens its grip.",
        "effects": { "staminaDelta": 8, "giDelta": -2, "timeDeltaSec": 60, "hypeDelta": -2 }
      },
      {
        "label": "Push through it",
        "outcomeText": "You keep pace. The stitch keeps pace. You are now in a long-term relationship.",
        "effects": { "staminaDelta": -7, "giDelta": 4, "timeDeltaSec": 15, "hypeDelta": 4 }
      },
      {
        "label": "Walk it out",
        "outcomeText": "You walk for a minute. It feels like three. The stitch apologizes by leaving.",
        "effects": { "staminaDelta": 12, "timeDeltaSec": 100, "hypeDelta": -7 }
      }
    ]
  },
  {
    "id": "calf-cramp",
    "minMile": 12,
    "maxMile": 24,
    "title": "Calf Cramp",
    "description": "Your right calf seizes, releases, and then seizes again, as if testing which one you respond to.",
    "choices": [
      {
        "label": "Stop and stretch",
        "outcomeText": "You stretch against a lamppost and make eye contact with a dog. The calf calms down.",
        "effects": { "staminaDelta": 9, "timeDeltaSec": 70, "hypeDelta": -2 }
      },
      {
        "label": "Keep running on it",
        "outcomeText": "Your calf files a complaint and escalates it to a full labor strike.",
        "effects": { "staminaDelta": -12, "timeDeltaSec": 10, "hypeDelta": 5 }
      },
      {
        "label": "Pound a salt packet",
        "outcomeText": "You eat salt like it is a pre-workout. Your calf reconsiders and returns to work.",
        "effects": { "staminaDelta": 6, "giDelta": 8, "timeDeltaSec": 22, "hypeDelta": 3 }
      }
    ]
  },
  {
    "id": "bathroom-emergency",
    "minMile": 10,
    "maxMile": 24,
    "title": "A Very Urgent Situation",
    "description": "Your digestive system has called an emergency meeting. You are the only attendee and there is no agenda.",
    "choices": [
      {
        "label": "Find the next porta-potty",
        "outcomeText": "You lose time, dignity, and a sock. But you regain a functioning lower body.",
        "effects": { "giDelta": -36, "staminaDelta": 2, "timeDeltaSec": 140, "hypeDelta": -6 }
      },
      {
        "label": "Hold it with everything you have",
        "outcomeText": "You enter a zone of pure concentration. Your pace survives. Your soul does not.",
        "effects": { "giDelta": 14, "staminaDelta": -6, "timeDeltaSec": -10, "hypeDelta": 3 }
      },
      {
        "label": "Take the secret bushes",
        "outcomeText": "You find a discreet shrub. A cyclist rings a bell at the worst possible moment.",
        "effects": { "giDelta": -26, "timeDeltaSec": 80, "hypeDelta": -12 }
      }
    ]
  },
  {
    "id": "drafting-stranger",
    "minMile": 12,
    "maxMile": 22,
    "title": "A Stranger Is Drafting You",
    "description": "You can hear breathing directly behind you. Someone has decided your pace is their pace and your personal space is negotiable.",
    "choices": [
      {
        "label": "Let them draft",
        "outcomeText": "You carry a stranger for a mile. No words are exchanged. The bond is real.",
        "effects": { "staminaDelta": -3, "timeDeltaSec": 5, "hypeDelta": 5 }
      },
      {
        "label": "Surge to drop them",
        "outcomeText": "You accelerate. They follow. You accelerate again. They do not. Victory is petty and delicious.",
        "effects": { "staminaDelta": -10, "timeDeltaSec": -25, "hypeDelta": 10 }
      },
      {
        "label": "Make awkward conversation",
        "outcomeText": "You ask about their fueling strategy. They answer in a full paragraph. You lose focus.",
        "effects": { "staminaDelta": -2, "giDelta": 1, "timeDeltaSec": 20, "hypeDelta": 6 }
      }
    ]
  },
  {
    "id": "looking-strong",
    "minMile": 8,
    "maxMile": 22,
    "title": "Your Friend Says You Look Strong",
    "description": "A friend yells that you are looking strong. You are currently held together by caffeine, tape, and a single positive thought.",
    "choices": [
      {
        "label": "Believe them",
        "outcomeText": "You are suddenly 4% faster and 100% more delusional. It works.",
        "effects": { "staminaDelta": 1, "timeDeltaSec": -10, "hypeDelta": 8 }
      },
      {
        "label": "Laugh internally",
        "outcomeText": "You smile and keep the suffering private. Very stoic. Very slow.",
        "effects": { "staminaDelta": 2, "timeDeltaSec": 5, "hypeDelta": 3 }
      },
      {
        "label": "Admit the truth",
        "outcomeText": "You tell them you are dying. They offer a hug. Nobody has time for this.",
        "effects": { "staminaDelta": 4, "timeDeltaSec": 15, "hypeDelta": 6 }
      }
    ]
  },
  {
    "id": "proposal",
    "minMile": 10,
    "maxMile": 20,
    "title": "Wedding Proposal at Mile 10",
    "description": "A stranger drops to one knee on the sideline. A crowd forms. The ring is visible. You are running directly through a major life event.",
    "choices": [
      {
        "label": "Stop and clap",
        "outcomeText": "You witness love, lose sixty seconds, and start crying before they do.",
        "effects": { "staminaDelta": 5, "timeDeltaSec": 60, "hypeDelta": 20 }
      },
      {
        "label": "Photo-hop the moment",
        "outcomeText": "You are now in the background of a proposal photo, mid-sweat, mouth open.",
        "effects": { "staminaDelta": -3, "timeDeltaSec": 22, "hypeDelta": 14 }
      },
      {
        "label": "Keep racing",
        "outcomeText": "You refuse to participate in romance. The couple will be fine. Your pace will not.",
        "effects": { "staminaDelta": 1, "timeDeltaSec": -4, "hypeDelta": -7 }
      }
    ]
  },
  {
    "id": "orange-slices",
    "minMile": 8,
    "maxMile": 22,
    "title": "Orange Slice Kids",
    "description": "A group of kids holds out tiny paper cups of orange slices like they invented hydration. They are extremely proud of this.",
    "choices": [
      {
        "label": "Take two slices",
        "outcomeText": "You take two orange slices and immediately become a children's hero.",
        "effects": { "staminaDelta": 8, "giDelta": 4, "timeDeltaSec": 8, "hypeDelta": 7 }
      },
      {
        "label": "Take one and say thank you",
        "outcomeText": "A single slice and impeccable manners. The kids are mildly impressed.",
        "effects": { "staminaDelta": 4, "timeDeltaSec": 3, "hypeDelta": 5 }
      },
      {
        "label": "Pass on the oranges",
        "outcomeText": "You decline citrus. One kid looks at you like you kicked a pumpkin.",
        "effects": { "staminaDelta": -1, "giDelta": -1, "hypeDelta": -3 }
      }
    ]
  },
  {
    "id": "chafe-emergency",
    "minMile": 12,
    "maxMile": 24,
    "title": "Chafe Emergency",
    "description": "A private area has become public news. Every step is now a small negotiation with friction.",
    "choices": [
      {
        "label": "Stop for body glide",
        "outcomeText": "You apply the magic stick with the urgency of a pit crew. Order is restored.",
        "effects": { "staminaDelta": 7, "timeDeltaSec": 45, "hypeDelta": -3 }
      },
      {
        "label": "Ignore the situation",
        "outcomeText": "You ignore the chafe. The chafe does not ignore you. It has notes.",
        "effects": { "staminaDelta": -9, "timeDeltaSec": 2, "hypeDelta": 4 }
      },
      {
        "label": "Adjust your shorts mid-stride",
        "outcomeText": "You perform a discreet adjustment. A spectator sees everything. You salute.",
        "effects": { "staminaDelta": -2, "giDelta": 1, "timeDeltaSec": 12, "hypeDelta": 2 }
      }
    ]
  },
  {
    "id": "fogged-glasses",
    "minMile": 8,
    "maxMile": 20,
    "title": "Fogged Sunglasses",
    "description": "Your sunglasses have fogged with the moisture of your own effort. You are now navigating by memory and hope.",
    "choices": [
      {
        "label": "Wipe them on your shirt",
        "outcomeText": "You clean the lenses with a shirt that is 60% sweat. Vision improves to 40%.",
        "effects": { "staminaDelta": 2, "timeDeltaSec": 15, "hypeDelta": 1 }
      },
      {
        "label": "Run blind",
        "outcomeText": "You trust the course. The course has a pothole. You have a new ankle.",
        "effects": { "staminaDelta": -6, "timeDeltaSec": -8, "hypeDelta": 4 }
      },
      {
        "label": "Ditch the glasses",
        "outcomeText": "You remove the glasses and immediately squint at everything like a disappointed coach.",
        "effects": { "staminaDelta": 2, "giDelta": 1, "timeDeltaSec": 5, "hypeDelta": 4 }
      }
    ]
  },
  {
    "id": "almost-there-sign",
    "minMile": 8,
    "maxMile": 18,
    "title": "You're Almost There! (Mile 8)",
    "description": "A spectator shouts that you are almost there. You are at mile 8. You have 18.2 miles to go. They say it again.",
    "choices": [
      {
        "label": "Yell the actual distance",
        "outcomeText": "You scream, 'WE ARE NOT ALMOST THERE.' The crowd applauds. Your throat hurts.",
        "effects": { "staminaDelta": -2, "timeDeltaSec": 6, "hypeDelta": 11 }
      },
      {
        "label": "Smile and keep running",
        "outcomeText": "You accept the lie as a gift. It carries you for half a mile.",
        "effects": { "staminaDelta": 1, "timeDeltaSec": 2, "hypeDelta": 4 }
      },
      {
        "label": "Question your reality",
        "outcomeText": "For one terrifying second you wonder if you started at mile 18. You did not.",
        "effects": { "staminaDelta": -3, "giDelta": 3, "timeDeltaSec": 10, "hypeDelta": -2 }
      }
    ]
  },
  {
    "id": "garmin-buzz",
    "minMile": 10,
    "maxMile": 24,
    "title": "Watch Buzzes: UNPRODUCTIVE",
    "description": "Mid-race, your watch buzzes with a training status notification. It says UNPRODUCTIVE. You are literally productively running a marathon.",
    "choices": [
      {
        "label": "Flip your wrist in defiance",
        "outcomeText": "You show the watch who is boss. It shows you a recovery score of 12.",
        "effects": { "staminaDelta": -1, "timeDeltaSec": 8, "hypeDelta": 11 }
      },
      {
        "label": "Argue with the watch",
        "outcomeText": "You explain your training block to a piece of glass. The glass remains unconvinced.",
        "effects": { "staminaDelta": -2, "timeDeltaSec": 24, "hypeDelta": 9 }
      },
      {
        "label": "Ignore it",
        "outcomeText": "You ignore the watch. It buzzes again ten seconds later out of spite.",
        "effects": { "staminaDelta": 2, "timeDeltaSec": 3, "hypeDelta": 2 }
      }
    ]
  },
  {
    "id": "mimosa-stand",
    "minMile": 14,
    "maxMile": 26.2,
    "title": "Mimosa Stand",
    "description": "Someone has set up a folding table with mimosas. There are actual champagne flutes. This is either elite race support or a trap.",
    "choices": [
      {
        "label": "Full mimosa",
        "outcomeText": "You drink a mimosa at mile 16. The champagne bubbles file a complaint with your stomach.",
        "effects": { "staminaDelta": 6, "giDelta": 15, "timeDeltaSec": 35, "hypeDelta": 16 }
      },
      {
        "label": "One sip",
        "outcomeText": "A civilized sip of orange juice with aspirations. You feel fancy for 400 meters.",
        "effects": { "staminaDelta": 3, "giDelta": 6, "timeDeltaSec": 12, "hypeDelta": 8 }
      },
      {
        "label": "Decline and stay focused",
        "outcomeText": "You skip the mimosas. The table applauds your discipline sarcastically.",
        "effects": { "hypeDelta": -4, "timeDeltaSec": -5 }
      }
    ]
  },
  {
    "id": "podcast-guy",
    "minMile": 12,
    "maxMile": 24,
    "title": "Podcast Guy at Full Volume",
    "description": "The runner beside you is listening to a podcast without headphones. It is a 90-minute episode about optimizing sleep.",
    "choices": [
      {
        "label": "Listen in",
        "outcomeText": "You learn about sleep debt while actively creating more of it. Fascinating.",
        "effects": { "staminaDelta": 3, "timeDeltaSec": 28, "hypeDelta": 5 }
      },
      {
        "label": "Change course to escape",
        "outcomeText": "You swerve onto the far side of the road. The audio follows like a curse.",
        "effects": { "staminaDelta": -3, "timeDeltaSec": 14, "hypeDelta": 1 }
      },
      {
        "label": "Ask for the episode name",
        "outcomeText": "You add a podcast to your queue. You will never listen to it.",
        "effects": { "staminaDelta": 1, "timeDeltaSec": 20, "hypeDelta": 7 }
      }
    ]
  },
  {
    "id": "wall-approaches",
    "minMile": 18,
    "maxMile": 22,
    "title": "The Wall Approaches",
    "description": "Somewhere around mile 19, the road tilts slightly upward and your legs begin transmitting emergency broadcasts.",
    "choices": [
      {
        "label": "Take a caffeine gel now",
        "outcomeText": "You deploy emergency caffeine. Your legs wake up confused and slightly angry.",
        "effects": { "staminaDelta": 11, "giDelta": 7, "timeDeltaSec": 10, "hypeDelta": 4 }
      },
      {
        "label": "Drop to zone 2 effort",
        "outcomeText": "You back off the pace. The race gets longer. The wall gets friendlier.",
        "effects": { "staminaDelta": 9, "timeDeltaSec": 55, "hypeDelta": -3 }
      },
      {
        "label": "Send it into the wall",
        "outcomeText": "You attack the wall. The wall has been waiting for this exact decision.",
        "effects": { "staminaDelta": -18, "timeDeltaSec": -30, "hypeDelta": 13 }
      }
    ]
  },
  {
    "id": "porta-mile-21",
    "minMile": 20,
    "maxMile": 24,
    "title": "The Mile 21 Porta-Potty",
    "description": "A single porta-potty stands alone around mile 21. It has a line. It has a smell. It has a strange gravitational pull.",
    "choices": [
      {
        "label": "Use it",
        "outcomeText": "You make a withdrawal from the bank of regret and lose two and a half minutes.",
        "effects": { "giDelta": -40, "staminaDelta": 4, "timeDeltaSec": 150, "hypeDelta": -5 }
      },
      {
        "label": "Hold it and survive",
        "outcomeText": "You hold it. Your face becomes a roadmap of poor decisions.",
        "effects": { "giDelta": 15, "staminaDelta": -7, "timeDeltaSec": -8, "hypeDelta": 3 }
      },
      {
        "label": "Stare at it and negotiate",
        "outcomeText": "You make eye contact with the porta-potty. It does not offer a deal.",
        "effects": { "giDelta": 4, "timeDeltaSec": 20, "hypeDelta": 4 }
      }
    ]
  },
  {
    "id": "broken-plate",
    "minMile": 16,
    "maxMile": 26.2,
    "title": "Carbon Plate Goes Crack",
    "description": "You hear a sound from beneath your foot that no $300 shoe should ever make. The carbon plate has opinions about mile 18.",
    "choices": [
      {
        "label": "Limp on",
        "outcomeText": "You keep running on a compromised plate. Your stride is now sponsored by ibuprofen.",
        "effects": { "staminaDelta": -4, "timeDeltaSec": 65, "hypeDelta": 3 }
      },
      {
        "label": "Stop and swap to backup flats",
        "outcomeText": "You perform a full shoe change on the sidewalk. A spectator calls it 'the world's saddest transition.'",
        "effects": { "staminaDelta": 6, "timeDeltaSec": 120, "hypeDelta": -4 }
      },
      {
        "label": "Pretend it is fine",
        "outcomeText": "You pretend the crack is part of the design. Your foot disagrees in writing.",
        "effects": { "staminaDelta": -8, "timeDeltaSec": 20, "hypeDelta": 7 }
      }
    ]
  },
  {
    "id": "five-k-math",
    "minMile": 20,
    "maxMile": 24,
    "title": "5K to Go Math",
    "description": "Someone yells five kilometers to go. Your brain tries to convert kilometers to miles while operating on four hours of sleep and one gel.",
    "choices": [
      {
        "label": "Do the math out loud",
        "outcomeText": "You calculate 3.1 miles three times and get three answers. None are correct.",
        "effects": { "staminaDelta": -4, "timeDeltaSec": 35, "hypeDelta": -4 }
      },
      {
        "label": "Ignore the units and run",
        "outcomeText": "You ignore math entirely. The finish line remains a theoretical place.",
        "effects": { "staminaDelta": -2, "timeDeltaSec": -10, "hypeDelta": 3 }
      },
      {
        "label": "Yell the conversion at everyone",
        "outcomeText": "You announce that 5K is 3.1 miles. The crowd shouts back that they know.",
        "effects": { "staminaDelta": -1, "timeDeltaSec": 12, "hypeDelta": 10 }
      }
    ]
  },
  {
    "id": "not-last-sign",
    "minMile": 20,
    "maxMile": 25,
    "title": "You're Not Last!",
    "description": "A spectator shouts, 'You're not last!' This is delivered with such genuine enthusiasm that you have to check behind you.",
    "choices": [
      {
        "label": "Thank them sincerely",
        "outcomeText": "You thank them. They cheer louder. A new personal best in emotional support.",
        "effects": { "staminaDelta": 2, "timeDeltaSec": 8, "hypeDelta": 13 }
      },
      {
        "label": "Check behind you",
        "outcomeText": "There is indeed someone behind you. You feel a complicated joy.",
        "effects": { "staminaDelta": -3, "timeDeltaSec": 15, "hypeDelta": 9 }
      },
      {
        "label": "Cry a little",
        "outcomeText": "One tear escapes. It is either gratitude or a salt imbalance. It helps.",
        "effects": { "staminaDelta": 3, "giDelta": 1, "timeDeltaSec": 10, "hypeDelta": 11 }
      }
    ]
  },
  {
    "id": "beer-mile-22",
    "minMile": 20,
    "maxMile": 25,
    "title": "Free Beer at Mile 22",
    "description": "A spectator has a cooler full of beer and the look of a man who peaked at mile 22. He offers you a can.",
    "choices": [
      {
        "label": "Pound the beer",
        "outcomeText": "You shotgun a beer at mile 22. Your stomach and your career both take a screenshot.",
        "effects": { "staminaDelta": 5, "giDelta": 18, "timeDeltaSec": 45, "hypeDelta": 20 }
      },
      {
        "label": "Sip and pass",
        "outcomeText": "A polite sip. You hand it back. He respects the restraint and the waste.",
        "effects": { "staminaDelta": 2, "giDelta": 7, "timeDeltaSec": 15, "hypeDelta": 10 }
      },
      {
        "label": "Pour it on your head",
        "outcomeText": "You pour beer on your head. A spectator captures it. It becomes a sticker.",
        "effects": { "staminaDelta": -1, "timeDeltaSec": 10, "hypeDelta": 16 }
      }
    ]
  },
  {
    "id": "clown-shoes",
    "minMile": 16,
    "maxMile": 24,
    "title": "Clown Shoes Overtake You",
    "description": "A runner in giant clown shoes and full greasepaint passes you at mile 19. The shoes squeak a rhythm. The rhythm is mocking you.",
    "choices": [
      {
        "label": "Hold your pace",
        "outcomeText": "You let the clown go. It is the most mature decision you have made all race.",
        "effects": { "staminaDelta": -2, "timeDeltaSec": -12, "hypeDelta": 5 }
      },
      {
        "label": "Applaud the clown",
        "outcomeText": "The clown does a small bow while running. You have never felt more alive.",
        "effects": { "staminaDelta": 1, "timeDeltaSec": 8, "hypeDelta": 9 }
      },
      {
        "label": "Ask where to buy those shoes",
        "outcomeText": "You discuss clown shoe sizing for a quarter mile. Your race plan takes a career break.",
        "effects": { "staminaDelta": -3, "timeDeltaSec": 25, "hypeDelta": 11 }
      }
    ]
  },
  {
    "id": "run-walk-siren",
    "minMile": 18,
    "maxMile": 26.2,
    "title": "The Run-Walk Siren",
    "description": "Your brain proposes a run-walk strategy in a voice that sounds suspiciously like your own. It is not your own. It is the wall.",
    "choices": [
      {
        "label": "Walk for 60 seconds",
        "outcomeText": "You walk for one minute. It feels like a spa day. You lose a minute and gain a friend.",
        "effects": { "staminaDelta": 12, "timeDeltaSec": 60, "hypeDelta": -6 }
      },
      {
        "label": "Bargain for 10 seconds",
        "outcomeText": "You walk ten seconds, then run again. The wall looks mildly annoyed.",
        "effects": { "staminaDelta": 5, "timeDeltaSec": 25, "hypeDelta": -2 }
      },
      {
        "label": "Refuse to negotiate",
        "outcomeText": "You tell the wall no. The wall respects it and raises the rent anyway.",
        "effects": { "staminaDelta": -8, "timeDeltaSec": -10, "hypeDelta": 8 }
      }
    ]
  },
  {
    "id": "pacer-bonks",
    "minMile": 18,
    "maxMile": 26.2,
    "title": "Your Pacer Bonks",
    "description": "The pacer you have been following for ten miles suddenly stops, hands on knees. The person holding the pace balloon is now holding on to hope.",
    "choices": [
      {
        "label": "Take over the pace",
        "outcomeText": "You grab the pace balloon and lead the group. Leadership is mostly pretending to be okay.",
        "effects": { "staminaDelta": -6, "timeDeltaSec": -18, "hypeDelta": 13 }
      },
      {
        "label": "Stop and help them",
        "outcomeText": "You share water and encouragement. The group finishes together, at a pace nobody planned.",
        "effects": { "staminaDelta": 3, "timeDeltaSec": 65, "hypeDelta": 15 }
      },
      {
        "label": "Leave them behind",
        "outcomeText": "You abandon the pacer. The pace balloon shrinks in your mirror. You feel efficient and terrible.",
        "effects": { "staminaDelta": -4, "timeDeltaSec": -15, "hypeDelta": -8 }
      }
    ]
  },
  {
    "id": "finish-line-math",
    "minMile": 24,
    "maxMile": 26.2,
    "title": "The Finish Line Math",
    "description": "You are close enough to do finish-line math. If you maintain this pace and the earth does not rotate unexpectedly, you will finish.",
    "choices": [
      {
        "label": "Trust the watch",
        "outcomeText": "You trust the numbers. The numbers are doing their best.",
        "effects": { "staminaDelta": -8, "timeDeltaSec": -15, "hypeDelta": 5 }
      },
      {
        "label": "Look for the finish arch",
        "outcomeText": "You scan the horizon. It is there. It is very far away. This was a mistake.",
        "effects": { "staminaDelta": 2, "timeDeltaSec": 10, "hypeDelta": 1 }
      },
      {
        "label": "Ask a spectator how far",
        "outcomeText": "They say, 'almost there.' At mile 25. You accept it this time.",
        "effects": { "staminaDelta": 1, "timeDeltaSec": 18, "hypeDelta": 5 }
      }
    ]
  },
  {
    "id": "sprint-challenger",
    "minMile": 24,
    "maxMile": 26.2,
    "title": "Sprint Finish Challenger",
    "description": "Someone beside you starts sprinting with 800 meters to go. You have no idea who they are. You have never wanted to beat anyone more.",
    "choices": [
      {
        "label": "Go with them",
        "outcomeText": "You enter a sprint finish you did not train for. The crowd loses its mind.",
        "effects": { "staminaDelta": -16, "timeDeltaSec": -30, "hypeDelta": 18 }
      },
      {
        "label": "Hold your pace",
        "outcomeText": "You let them go. They beat you by four seconds. You will remember this forever.",
        "effects": { "staminaDelta": 3, "timeDeltaSec": 5, "hypeDelta": -4 }
      },
      {
        "label": "Pretend you let them win",
        "outcomeText": "You tell yourself it was a pacing decision. Your ego nods. Your legs know the truth.",
        "effects": { "staminaDelta": 2, "timeDeltaSec": 10, "hypeDelta": 7 }
      }
    ]
  },
  {
    "id": "finish-photographer",
    "minMile": 24,
    "maxMile": 26.2,
    "title": "Finish Line Photographer",
    "description": "The official finish photographer is positioned at the line. Your face is currently a mixture of pain, salt, and determination.",
    "choices": [
      {
        "label": "Sprint for the shot",
        "outcomeText": "You accelerate for the camera. The photo will not show the suffering. The suffering is still there.",
        "effects": { "staminaDelta": -10, "timeDeltaSec": -15, "hypeDelta": 13 }
      },
      {
        "label": "Compose your finishing face",
        "outcomeText": "You arrange your expression into something between triumphant and alive.",
        "effects": { "staminaDelta": -2, "timeDeltaSec": 5, "hypeDelta": 10 }
      },
      {
        "label": "Hide behind a stranger",
        "outcomeText": "You use a stranger as a human shield. The photographer gets a great shot of their back.",
        "effects": { "staminaDelta": 2, "timeDeltaSec": 8, "hypeDelta": -6 }
      }
    ]
  },
  {
    "id": "mile-23-tears",
    "minMile": 22,
    "maxMile": 26.2,
    "title": "Tears at Mile 23",
    "description": "Without warning, you are crying. Not sad crying. Not happy crying. Marathon crying. The kind that arrives with no explanation and a wet face.",
    "choices": [
      {
        "label": "Let it happen",
        "outcomeText": "You let the tears flow. A spectator cheers harder. You are a documentary.",
        "effects": { "staminaDelta": 4, "timeDeltaSec": 20, "hypeDelta": 13 }
      },
      {
        "label": "Deny everything",
        "outcomeText": "You insist it is sweat. Everyone can tell it is not sweat.",
        "effects": { "staminaDelta": -5, "timeDeltaSec": -10, "hypeDelta": 5 }
      },
      {
        "label": "Blame the wind",
        "outcomeText": "You loudly blame the wind. There is no wind. Nobody argues with a crying runner.",
        "effects": { "staminaDelta": 1, "timeDeltaSec": 5, "hypeDelta": 7 }
      }
    ]
  },
  {
    "id": "one-mile-sign",
    "minMile": 24,
    "maxMile": 26.2,
    "title": "1 Mile To Go Sign",
    "description": "A sign says 1 MILE TO GO. Your body says that is a full marathon. Your watch says 25.2. The sign is technically correct and emotionally devastating.",
    "choices": [
      {
        "label": "Full send",
        "outcomeText": "You empty everything. There is a surprising amount left, all of it questionable.",
        "effects": { "staminaDelta": -18, "timeDeltaSec": -35, "hypeDelta": 17 }
      },
      {
        "label": "Steady to the line",
        "outcomeText": "You hold form and pace. Your legs thank you for the mature choice.",
        "effects": { "staminaDelta": -4, "timeDeltaSec": -8, "hypeDelta": 5 }
      },
      {
        "label": "Doubt the sign",
        "outcomeText": "You refuse to trust a sign at this stage. The sign was right. You lose time arguing.",
        "effects": { "staminaDelta": 2, "timeDeltaSec": 30, "hypeDelta": -3 }
      }
    ]
  },
  {
    "id": "boston-montage",
    "minMile": 20,
    "maxMile": 26.2,
    "title": "Boston Dream Montage",
    "description": "Your brain plays a montage of you crossing the Boston finish line, high-fiving strangers, and owning a jacket that costs more than your rent.",
    "choices": [
      {
        "label": "Visualize the jacket",
        "outcomeText": "You visualize the jacket. It is beautiful. You run like a person who deserves it.",
        "effects": { "staminaDelta": -4, "timeDeltaSec": -20, "hypeDelta": 13 }
      },
      {
        "label": "Get emotional",
        "outcomeText": "The montage makes you emotional. You run harder and cry slightly. Standard.",
        "effects": { "staminaDelta": 5, "timeDeltaSec": 25, "hypeDelta": 15 }
      },
      {
        "label": "Remember the entry fee",
        "outcomeText": "You remember Boston is expensive. The montage fades. The road returns.",
        "effects": { "staminaDelta": -2, "timeDeltaSec": 10, "hypeDelta": -4 }
      }
    ]
  },
  {
    "id": "mustache-crocs",
    "minMile": 16,
    "maxMile": 24,
    "title": "Mustache Runner in Crocs",
    "description": "A man with a handlebar mustache is running in Crocs with socks. He is holding a 7:30 pace and a conversation about craft beer.",
    "choices": [
      {
        "label": "Match his pace",
        "outcomeText": "You run alongside the Croc king. Your feet feel overdressed and underachieved.",
        "effects": { "staminaDelta": -8, "timeDeltaSec": -10, "hypeDelta": 8 }
      },
      {
        "label": "Compliment the Crocs",
        "outcomeText": "He says, 'sport mode.' You did not know there was a sport mode. You do now.",
        "effects": { "staminaDelta": 2, "timeDeltaSec": 15, "hypeDelta": 13 }
      },
      {
        "label": "Question everything",
        "outcomeText": "You spend a mile questioning your shoe choices, training, and life plan.",
        "effects": { "staminaDelta": 3, "timeDeltaSec": 20, "hypeDelta": 6 }
      }
    ]
  },
  {
    "id": "empty-flask",
    "minMile": 16,
    "maxMile": 26.2,
    "title": "Gel Flask Is Empty",
    "description": "You squeeze your gel flask. It makes a sad little air noise. You have entered the no-fuel zone with 8 miles remaining.",
    "choices": [
      {
        "label": "Beg for a gel",
        "outcomeText": "A stranger gives you a gel. You promise to name your next pet after them.",
        "effects": { "staminaDelta": 10, "giDelta": 8, "timeDeltaSec": 20, "hypeDelta": 4 }
      },
      {
        "label": "Survive on vibes",
        "outcomeText": "You run on vibes, grit, and the memory of a better breakfast.",
        "effects": { "staminaDelta": -10, "giDelta": 2, "timeDeltaSec": -5, "hypeDelta": 11 }
      },
      {
        "label": "Check the aid station",
        "outcomeText": "The aid station has water, bananas, and a volunteer with excellent energy.",
        "effects": { "staminaDelta": 6, "giDelta": 3, "timeDeltaSec": 30, "hypeDelta": 2 }
      }
    ]
  },
  {
    "id": "wrong-turn-marshal",
    "minMile": 18,
    "maxMile": 26.2,
    "title": "The Marshal Points Wrong",
    "description": "A course marshal waves you toward a street that definitely does not look like the course map. He is very confident. Confidence is not navigation.",
    "choices": [
      {
        "label": "Follow the marshal",
        "outcomeText": "You follow authority into a scenic detour. The detour is not scenic. It is long.",
        "effects": { "staminaDelta": -2, "timeDeltaSec": 115, "hypeDelta": -3 }
      },
      {
        "label": "Trust your instincts",
        "outcomeText": "You ignore the marshal. Your instincts are correct. His whistle is not.",
        "effects": { "staminaDelta": -6, "timeDeltaSec": -25, "hypeDelta": 9 }
      },
      {
        "label": "Start a group debate",
        "outcomeText": "Three runners stop to debate the route. The group eventually picks the wrong one together.",
        "effects": { "staminaDelta": -1, "timeDeltaSec": 40, "hypeDelta": 5 }
      }
    ]
  },
  {
    "id": "feral-crowd",
    "minMile": 24,
    "maxMile": 26.2,
    "title": "The Crowd Goes Feral",
    "description": "The crowd near the finish has lost all restraint. Strangers are screaming your bib number. Someone is ringing a cowbell directly into your ear.",
    "choices": [
      {
        "label": "High-five the entire line",
        "outcomeText": "You high-five twelve strangers. Your shoulder is destroyed. Your heart is full.",
        "effects": { "staminaDelta": -4, "timeDeltaSec": 10, "hypeDelta": 19 }
      },
      {
        "label": "Tunnel vision to the line",
        "outcomeText": "You block out the noise and lock on the finish. The cowbell follows you spiritually.",
        "effects": { "staminaDelta": -6, "timeDeltaSec": -15, "hypeDelta": 6 }
      },
      {
        "label": "Soak it in",
        "outcomeText": "You slow down and absorb the noise. For one moment, you are the main character.",
        "effects": { "staminaDelta": 3, "timeDeltaSec": 25, "hypeDelta": 16 }
      }
    ]
  }
]
;
