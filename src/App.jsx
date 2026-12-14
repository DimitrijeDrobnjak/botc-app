import { useState, useEffect, useRef } from "react";

import { troubleBrewing } from "./data/troubleBrewing";
import { badMoonRising } from "./data/badMoonRising";
import { sectsAndViolets } from "./data/sectsAndViolets";
import { customScript } from "./data/custom";
import { importScriptFile, parseScriptJson } from "./scriptImport";

import ccc from "./assets/ccc.png";
import botcText from "./assets/botctext.webp"

import tbLogo from "./assets/editions/tb_logo.webp";
import bmrLogo from "./assets/editions/bmr_logo.webp";
import snvLogo from "./assets/editions/snv_logo.webp";
import customLogo from "./assets/editions/custom_logo.webp";

import circle from "./assets/grimoire/circle.png";
import reminderToken from "./assets/grimoire/reminderToken.png";
import deathMark from "./assets/grimoire/death.png";

import b_snv from "./assets/backgrounds/b_snv.png";
import b_bmr from "./assets/backgrounds/b_bmr.png";
import b_tb from "./assets/backgrounds/b_tb.png";
import b_custom from "./assets/backgrounds/b_custom.png";
import gameTable from "./assets/backgrounds/game.png"

import tbSheet from "./assets/sheets/tb_script.png";
import bmrSheet from "./assets/sheets/bmr_script.png";
import snvSheet from "./assets/sheets/snv_script.png";
import playerCountImage from "./assets/sheets/playerCount.jpeg";
import drunkIcon from "./assets/roles/tb/drunk_g.webp";


// =========================================================
// HELPERS (van komponente)
// =========================================================

// Normalizuje ime role za poređenje: "Lil' Monsta" -> "lilmonsta", "Pit-Hag" -> "pithag"
const norm = (s) => (s || "").toLowerCase().replace(/[^a-z]/g, "");

// Tip role (Townsfolk / Outsider / Minion / Demon) za bilo koju rolu iz bilo koje skripte
const ROLE_TYPE_MAP = (() => {
  const map = {};
  const add = (list, type) =>
    (list || []).forEach((r) => {
      if (!map[norm(r.name)]) map[norm(r.name)] = type;
    });
  [troubleBrewing, badMoonRising, sectsAndViolets, customScript].forEach((ed) => {
    add(ed.townsfolk, "Townsfolk");
    add(ed.outsiders, "Outsider");
    add(ed.minions, "Minion");
    add(ed.demon, "Demon");
  });
  return map;
})();

const getRoleType = (name) => ROLE_TYPE_MAP[norm(name)] || "";
const isEvilRole = (name) => {
  const t = getRoleType(name);
  return t === "Minion" || t === "Demon";
};
const GOOD_RGB = "106, 156, 242";
const EVIL_RGB = "226, 71, 79";
const teamRgb = (name) => (isEvilRole(name) ? EVIL_RGB : GOOD_RGB);

// Ručno izabran tim (zupčanik) ima prednost nad prirodnim timom role
const isEvilPlayer = (role) =>
  role?.alignment ? role.alignment === "evil" : isEvilRole(role?.name);

// Prebojava ikonicu (plava <-> crvena) kada je tim promenjen
const recolorFilter = (role) => {
  if (!role?.alignment) return undefined;
  const natural = isEvilRole(role.name) ? "evil" : "good";
  if (natural === role.alignment) return undefined;
  return role.alignment === "good" ? "url(#recolor-good)" : "url(#recolor-evil)";
};

// SVG filteri za prebojavanje ikonica (svetlina -> nijansa pravih good/evil ikonica)
function RecolorFilters() {
  const lum = "0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0 0 0 1 0";
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs>
        <filter id="recolor-good" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values={lum} />
          <feComponentTransfer>
            <feFuncR type="table" tableValues="0.000 0.007 0.014 0.021 0.027 0.052 0.090 0.128 0.190 0.290 0.390 0.473 0.529 0.586 0.643 0.700 0.757 0.812 0.866 0.919 0.960" />
            <feFuncG type="table" tableValues="0.160 0.267 0.346 0.406 0.466 0.514 0.555 0.596 0.635 0.671 0.708 0.741 0.767 0.794 0.821 0.850 0.879 0.905 0.930 0.955 0.980" />
            <feFuncB type="table" tableValues="0.400 0.543 0.622 0.659 0.695 0.725 0.750 0.775 0.798 0.818 0.838 0.855 0.869 0.882 0.896 0.910 0.924 0.934 0.941 0.949 0.970" />
          </feComponentTransfer>
        </filter>
        <filter id="recolor-evil" colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values={lum} />
          <feComponentTransfer>
            <feFuncR type="table" tableValues="0.220 0.250 0.279 0.309 0.338 0.380 0.430 0.480 0.525 0.561 0.598 0.639 0.685 0.732 0.780 0.830 0.880 0.917 0.946 0.974 0.990" />
            <feFuncG type="table" tableValues="0.010 0.015 0.019 0.024 0.028 0.036 0.045 0.054 0.081 0.135 0.188 0.255 0.341 0.428 0.517 0.610 0.703 0.781 0.849 0.916 0.960" />
            <feFuncB type="table" tableValues="0.010 0.015 0.019 0.024 0.028 0.039 0.055 0.071 0.099 0.145 0.192 0.252 0.332 0.412 0.496 0.585 0.674 0.749 0.813 0.877 0.930" />
          </feComponentTransfer>
        </filter>
      </defs>
    </svg>
  );
}


const CATEGORY_LABELS = {
  townsfolk: "Townsfolk",
  outsiders: "Outsiders",
  minions: "Minions",
  demon: "Demons",
};

// Preporučen raspored po broju igrača: [Townsfolk, Outsiders, Minions, Demons]
const PLAYER_COUNTS = {
  5: [3, 0, 1, 1],
  6: [3, 1, 1, 1],
  7: [5, 0, 1, 1],
  8: [5, 1, 1, 1],
  9: [5, 2, 1, 1],
  10: [7, 0, 2, 1],
  11: [7, 1, 2, 1],
  12: [7, 2, 2, 1],
  13: [9, 0, 3, 1],
  14: [9, 1, 3, 1],
  15: [9, 2, 3, 1],
};
const recommendedFor = (n) => (n < 5 ? null : PLAYER_COUNTS[Math.min(n, 15)]);

// Role koje menjaju raspored (zagrade [ ] na skripti)
// out: dozvoljene promene broja Outsidera | "any" = bilo koliko
// min / dem: promena broja Miniona / Demona
const SETUP_MODS = {
  baron: { out: [2], text: "+2 Outsiders" },
  godfather: { out: [-1, 1], text: "−1 or +1 Outsider" },
  fanggu: { out: [1], text: "+1 Outsider" },
  vigormortis: { out: [-1], text: "−1 Outsider" },
  balloonist: { out: [0, 1], text: "+0 or +1 Outsider" },
  hermit: { out: [-1, 0], text: "−0 or −1 Outsider" },
  kazali: { out: "any", text: "any number of Outsiders" },
  lordoftyphon: { min: 1, out: "any", text: "+1 Minion, any Outsiders" },
  lilmonsta: { min: 1, text: "+1 Minion" },
  summoner: { dem: -1, text: "no Demon" },
  atheist: { noEvil: true, text: "no evil characters" },
  legion: { free: true, text: "most players are Legion" },
};

// Role koje zahtevaju drugu rolu u igri
const SETUP_NEEDS = {
  huntsman: "Damsel",
  choirboy: "King",
};

// Napomene bez uticaja na brojke
const SETUP_NOTES = {
  villageidiot: "+0 to +2 extra Village Idiots (1 extra is drunk)",
  bountyhunter: "1 Townsfolk is evil",
  marionette: "must sit next to the Demon",
  xaan: "X = number of Outsiders",
};

const uniq = (arr) => [...new Set(arr)].sort((a, b) => a - b);

// Izračunaj dozvoljene brojke [Townsfolk, Outsiders, Minions, Demons] za izabrane role
function computeSetup(playersN, roleNorms, fakeTownsfolk) {
  const rec = recommendedFor(playersN);
  if (!rec) return null;

  const present = [...new Set(roleNorms)];
  const mods = present.filter((k) => SETUP_MODS[k]).map((k) => ({ key: k, ...SETUP_MODS[k] }));

  let outDeltas = [0];
  let anyOut = false;
  let minD = 0;
  let demD = 0;
  let noEvil = false;
  let free = false;

  mods.forEach((m) => {
    if (m.out === "any") anyOut = true;
    else if (m.out) outDeltas = uniq(outDeltas.flatMap((a) => m.out.map((b) => a + b)));
    minD += m.min || 0;
    demD += m.dem || 0;
    if (m.noEvil) noEvil = true;
    if (m.free) free = true;
  });

  const minT = noEvil ? 0 : Math.max(0, rec[2] + minD);
  const demT = noEvil ? 0 : Math.max(0, rec[3] + demD);
  const evil = minT + demT;
  const maxOut = Math.max(0, playersN - evil);

  const outSet = (anyOut
    ? Array.from({ length: maxOut + 1 }, (_, i) => i)
    : uniq(outDeltas.map((d) => Math.max(0, rec[1] + d)))
  ).filter((o) => o <= maxOut);

  const combos = outSet.map((o) => [playersN - evil - o + fakeTownsfolk, o, minT, demT]);

  const needs = present
    .filter((k) => SETUP_NEEDS[k] && !present.includes(norm(SETUP_NEEDS[k])))
    .map((k) => ({ key: k, need: SETUP_NEEDS[k] }));
  const notes = present.filter((k) => SETUP_NOTES[k]).map((k) => ({ key: k, text: SETUP_NOTES[k] }));

  return {
    free,
    anyOut,
    mods,
    needs,
    notes,
    combos,
    sets: [
      uniq(combos.map((c) => c[0])),
      uniq(combos.map((c) => c[1])),
      [minT],
      [demT],
    ],
  };
}

const formatTarget = (set, any) => {
  if (any) return "any";
  if (set.length === 1) return String(set[0]);
  const contiguous = set.every((v, i) => i === 0 || v === set[i - 1] + 1);
  return contiguous && set.length > 2 ? `${set[0]}–${set[set.length - 1]}` : set.join(" or ");
};

// Night order (normalizovana imena). Specijalni koraci: dusk, minioninfo, demoninfo, dawn.
const NIGHT_ORDER = {
  first: [
    "dusk", "wraith", "lordoftyphon", "kazali", "boffin", "philosopher", "alchemist",
    "poppygrower", "yaggababble", "magician", "minioninfo", "snitch", "lunatic",
    "summoner", "demoninfo", "king", "sailor", "marionette", "engineer", "preacher",
    "lilmonsta", "lleech", "xaan", "poisoner", "widow", "courtier", "wizard",
    "snakecharmer", "godfather", "organgrinder", "devilsadvocate", "eviltwin", "witch",
    "cerenovus", "fearmonger", "harpy", "mezepheles", "pukka", "pixie", "huntsman",
    "damsel", "amnesiac", "washerwoman", "librarian", "investigator", "chef", "empath",
    "fortuneteller", "butler", "grandmother", "clockmaker", "dreamer", "seamstress",
    "steward", "knight", "noble", "balloonist", "shugenja", "villageidiot",
    "bountyhunter", "nightwatchman", "cultleader", "spy", "ogre", "highpriestess",
    "general", "chambermaid", "mathematician", "leviathan", "vizier", "dawn",
  ],
  other: [
    "dusk", "wraith", "philosopher", "poppygrower", "sailor", "engineer", "preacher",
    "xaan", "poisoner", "courtier", "innkeeper", "wizard", "gambler", "acrobat",
    "snakecharmer", "monk", "organgrinder", "devilsadvocate", "witch", "cerenovus",
    "pithag", "fearmonger", "harpy", "mezepheles", "scarletwoman", "summoner", "lunatic",
    "exorcist", "lycanthrope", "princess", "legion", "imp", "zombuul", "pukka",
    "shabaloth", "po", "fanggu", "nodashii", "vortox", "lordoftyphon", "vigormortis",
    "ojo", "alhadikhia", "lleech", "lilmonsta", "yaggababble", "kazali", "assassin",
    "godfather", "gossip", "hatter", "barber", "sweetheart", "plaguedoctor", "sage",
    "banshee", "professor", "choirboy", "huntsman", "damsel", "amnesiac", "farmer",
    "tinker", "moonchild", "grandmother", "ravenkeeper", "empath", "fortuneteller",
    "undertaker", "dreamer", "flowergirl", "towncrier", "oracle", "seamstress",
    "juggler", "balloonist", "villageidiot", "king", "bountyhunter", "nightwatchman",
    "cultleader", "butler", "spy", "highpriestess", "general", "chambermaid",
    "mathematician", "riot", "leviathan", "dawn",
  ],
};

// Role koje se bude i kad su (upravo) mrtve — ne gube broj u night orderu
const WAKES_WHEN_DEAD = new Set([
  "ravenkeeper", "sweetheart", "barber", "sage", "farmer", "moonchild",
  "plaguedoctor", "banshee",
]);

const NIGHT_STEPS = {
  dusk: {
    glyph: "☾",
    title: "Dusk",
    desc: "Check that all players have their eyes closed.",
  },
  minioninfo: {
    glyph: "✶",
    title: "Minion Info",
    desc: "Wake all Minions. Show them who the Demon is and who the other Minions are.",
  },
  demoninfo: {
    glyph: "✶",
    title: "Demon Info",
    desc: "Wake the Demon. Show them their Minions and 3 not-in-play good characters (bluffs).",
  },
  dawn: {
    glyph: "☀",
    title: "Dawn",
    desc: "Wait a few seconds, then call for everyone to open their eyes.",
  },
};

// Mali SVG set ikonica
const ICON_PATHS = {
  menu: (
    <>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </>
  ),
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />,
  skull: (
    <>
      <path d="M12 3a8 8 0 0 0-8 8c0 2.7 1.3 4.5 3 5.6V20h10v-3.4c1.7-1.1 3-2.9 3-5.6a8 8 0 0 0-8-8z" />
      <circle cx="9" cy="11.5" r="1.7" fill="currentColor" />
      <circle cx="15" cy="11.5" r="1.7" fill="currentColor" />
      <path d="M10.5 20v-2.2M13.5 20v-2.2" />
    </>
  ),
  roles: (
    <>
      <circle cx="7.5" cy="7.5" r="3.2" />
      <circle cx="16.5" cy="7.5" r="3.2" />
      <circle cx="7.5" cy="16.5" r="3.2" />
      <circle cx="16.5" cy="16.5" r="3.2" />
    </>
  ),
  mask: (
    <>
      <path d="M3 6.5c3 0 6-1.6 9-1.6s6 1.6 9 1.6c0 7-4 12-9 12s-9-5-9-12z" />
      <path d="M7.5 10.5c.8-.7 2.2-.7 3 0M13.5 10.5c.8-.7 2.2-.7 3 0M9.5 14.5c1.5 1 3.5 1 5 0" />
    </>
  ),
  scroll: (
    <>
      <path d="M8 3h10a2 2 0 0 1 0 4h-2" />
      <path d="M8 3a2 2 0 0 0-2 2v13a3 3 0 0 0 3 3h8a2 2 0 0 0 2-2V7" />
      <path d="M9.5 11h6M9.5 15h6" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
  trash: (
    <>
      <path d="M4 7h16M9.5 7V4.5h5V7M6 7l1 13h10l1-13" />
      <path d="M10 11v5.5M14 11v5.5" />
    </>
  ),
  back: <path d="M15 5l-7 7 7 7" />,
  eye: (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  book: (
    <>
      <path d="M4 19.5V5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2 2 2 0 0 0 2 2h14" />
      <path d="M8 7h8M8 11h6" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  upload: (
    <>
      <path d="M12 15V4M7.5 8.5 12 4l4.5 4.5" />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
    </>
  ),
  expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  shrink: <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />,
  play: <path d="M7 4.5l12 7.5-12 7.5z" />,
  edit: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16z" />
      <path d="M13.5 6.5l4 4" />
    </>
  ),
  chart: (
    <>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </>
  ),
  shuffle: (
    <>
      <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
    </>
  ),
  list: (
    <>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <circle cx="4.5" cy="6" r="1.2" fill="currentColor" />
      <circle cx="4.5" cy="12" r="1.2" fill="currentColor" />
      <circle cx="4.5" cy="18" r="1.2" fill="currentColor" />
    </>
  ),
};

function Icon({ name, size = 18, style }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
      aria-hidden="true"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}

// Dekorativne žeravice u pozadini
const EMBER_SEEDS = Array.from({ length: 16 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  delay: (i * 1.7) % 11,
  duration: 9 + ((i * 3) % 8),
  size: 2 + (i % 3),
  drift: ((i % 5) - 2) * 22,
}));

function Embers() {
  return (
    <div className="embers" aria-hidden="true">
      {EMBER_SEEDS.map((e, i) => (
        <span
          key={i}
          style={{
            left: `${e.left}%`,
            width: e.size * 2,
            height: e.size * 2,
            animationDelay: `${e.delay}s`,
            animationDuration: `${e.duration}s`,
            "--drift": `${e.drift}px`,
          }}
        />
      ))}
    </div>
  );
}

function Modal({ title, subtitle, onClose, children, footer, className = "", solid = false, headerExtra }) {
  return (
    <div
      className={`modal-backdrop${solid ? " modal-backdrop--solid" : ""}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onTouchStart={(e) => e.stopPropagation()}
    >
      <div className={`modal ${className}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        {headerExtra}
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}


// =========================================================
// SHOW TO PLAYER — kartice koje Storyteller pokazuje igračima
// pick: koliko rola se bira | number: bira se broj | custom: slobodan tekst
// script: na kartici se prikazuju sve role iz skripte (da igrač pokaže)
// =========================================================
const SHOW_CARD_GROUPS = [
  {
    group: "Characters",
    items: [
      { id: "yourrole", title: "Your character is now", pick: 1, icon: "roles" },
      { id: "youare", title: "You are", pick: 1, icon: "roles" },
      { id: "selected", title: "This character selected you", pick: 1, icon: "roles" },
      { id: "learn", title: "You learn this character", pick: 1, icon: "roles" },
      { id: "inplay", title: "These characters are in play", pick: 3, icon: "roles" },
      { id: "bluffs", title: "These characters are not in play", pick: 3, useBluffs: true, icon: "mask" },
    ],
  },
  {
    group: "Alignment",
    items: [
      { id: "evil", title: "You are now Evil", tone: "evil", big: true, icon: "skull" },
      { id: "good", title: "You are now Good", tone: "good", big: true, icon: "moon" },
      { id: "demon", title: "You are the Demon", tone: "evil", big: true, icon: "skull" },
      { id: "minions", title: "These are your Minions", tone: "evil", icon: "skull" },
    ],
  },
  {
    group: "Prompts",
    items: [
      { id: "chooseplayer", title: "Choose a player", icon: "list" },
      { id: "choose2", title: "Choose 2 players", icon: "list" },
      { id: "choose3", title: "Choose 3 players", icon: "list" },
      { id: "choosechar", title: "Choose a character", script: true, icon: "roles" },
      { id: "useability", title: "Do you want to use your ability?", icon: "gear" },
      { id: "mad", title: "You are mad that you are", pick: 1, icon: "mask" },
    ],
  },
  {
    group: "Answers",
    items: [
      { id: "yes", title: "Yes", tone: "good", huge: true, icon: "moon" },
      { id: "no", title: "No", tone: "evil", huge: true, icon: "moon" },
      { id: "number", title: "Your number is", number: true, icon: "chart" },
      { id: "custom", title: "", custom: true, icon: "scroll" },
    ],
  },
];

const MAX_SAVED_SCRIPTS = 10;
const SAVED_SCRIPTS_KEY = "botc_saved_scripts";
const ACTIVE_SCRIPT_KEY = "botc_active_script";

const CUSTOM_ROLE_BY_NAME = Object.fromEntries(
  Object.values(customScript)
    .flat()
    .map((r) => [r.name, r])
);

// Fullscreen (radi u Chrome-u na Androidu i preko običnog http-a)
const canFullscreen = () =>
  typeof document !== "undefined" && !!document.documentElement.requestFullscreen;
const isInstalledApp = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(display-mode: fullscreen), (display-mode: standalone)").matches;
const toggleFullscreen = () => {
  if (document.fullscreenElement) {
    document.exitFullscreen?.().catch(() => {});
  } else {
    document.documentElement
      .requestFullscreen?.({ navigationUI: "hide" })
      .catch(() => {});
  }
};

const makeId = () =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now()}_${Math.random()}`;

export default function App() {
  
  const [screen, setScreen] = useState("menu");
  const [script, setScript] = useState(null);
  const [selectedRoles, setSelectedRoles] = useState([]);
  const [showAllRoles, setShowAllRoles] = useState(false);
  const [showAllRolesMenu, setShowAllRolesMenu] = useState(false);
  const [gamePhase, setGamePhase] = useState("menu");
  const [assignedRoles, setAssignedRoles] = useState([]);
  const [currentPlayer, setCurrentPlayer] = useState(0);
  const [showNightOrder, setShowNightOrder] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [drunkEnabled, setDrunkEnabled] = useState(0);
  const [marionetteEnabled, setMarionetteEnabled] = useState(0);
  const [reminderPositions, setReminderPositions] = useState({});
  const [playerNameInput, setPlayerNameInput] = useState("");
  const [tokenPositions, setTokenPositions] = useState({});
  const [pendingRoles, setPendingRoles] = useState([]);
const [customOrderPicks, setCustomOrderPicks] = useState([]);
  const [dragging, setDragging] = useState({ id: null, type: null });
  const [playerStatus, setPlayerStatus] = useState({});
  const [showCharacterSheet, setShowCharacterSheet] = useState(false);
  const [jugglerMap, setJugglerMap] = useState({});
    const [oracleMap, setOracleMap] = useState({});
  const [mathematicianMap, setMathematicianMap] = useState({});
  const [selectedRole, setSelectedRole] = useState(null);
  const [temporaryRoles, setTemporaryRoles] = useState([]);
  const [moved, setMoved] = useState(false);
  const [showBluffs, setShowBluffs] = useState(false);
const [showBluffRolePicker, setShowBluffRolePicker] = useState(false);
const [activeBluffIndex, setActiveBluffIndex] = useState(null);
const [bluffs, setBluffs] = useState([null, null, null]);
  const [tokenMark, setTokenMark] = useState({});
  const [showPromptMenu, setShowPromptMenu] = useState(false);
  const [customPrompt, setCustomPrompt] = useState("");
  const [customReminders, setCustomReminders] = useState([]);
  const [deletedReminders, setDeletedReminders] = useState([]);
  const [reminderRoles, setReminderRoles] = useState([]);
  const [overTrash, setOverTrash] = useState(false);
  const [deathMarks, setDeathMarks] = useState([]);
  const [roleChangeIndex, setRoleChangeIndex] = useState(null);
  const [playerName, setPlayerName] = useState("");
  const [roleChangePick, setRoleChangePick] = useState(null);
  const [roleSearch, setRoleSearch] = useState("");
  const [showDeathScreen, setShowDeathScreen] = useState(false);
  const [showSheet, setShowSheet] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [nightTab, setNightTab] = useState("first");
  const [showCountChart, setShowCountChart] = useState(false);
  // ---- REMINDERI ZAKAČENI ZA TOKENE ---- (reminderId -> tokenKey)
  const [reminderAttach, setReminderAttach] = useState({});
  // keš rasporeda: zakačeni reminderi pamte svoje mesto u odnosu na token,
  // a "stamp" govori koji je reminder poslednji pomeren (on se pomera ako je gužva)
  const layoutCacheRef = useRef({ att: {}, loose: {} });
  const moveStampRef = useRef({});

  // posle svakog crtanja: upiši izračunate pozicije slobodnih remindera u stanje,
  // tako da se više nikad ne pomeraju sami
  useEffect(() => {
    const loose = layoutCacheRef.current.loose;
    const ids = Object.keys(loose || {});
    if (!ids.length) return;
    layoutCacheRef.current.loose = {};
    const normal = {};
    const temp = {};
    ids.forEach((rid) => {
      const { x, y, temp: isTemp } = loose[rid];
      (isTemp ? temp : normal)[rid] = { x, y };
    });
    if (Object.keys(normal).length)
      setReminderPositions((prev) => ({ ...prev, ...normal }));
    if (Object.keys(temp).length)
      setTokenPositions((prev) => ({ ...prev, ...temp }));
  });
  const [alignmentInput, setAlignmentInput] = useState(null);

  // ---- IMPORT SKRIPTE (screenshot / PDF / JSON) ----
  const [importOpen, setImportOpen] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [importProgress, setImportProgress] = useState({ msg: "", pct: 0 });
  const [importError, setImportError] = useState("");
  const [importJson, setImportJson] = useState("");
  const [importNotice, setImportNotice] = useState("");
  const [importDragOver, setImportDragOver] = useState(false);

  const applyImport = ({ title, roles }) => {
    if (!roles.length) {
      setImportError(
        "No characters were recognised. Try a sharper, uncropped screenshot, the PDF, or the JSON from the Script Tool."
      );
      return;
    }
    const name = (title || "Imported Script").slice(0, 32);
    setCustomScriptDraft(roles);
    setScriptNameInput(name);
    setRoleSearch("");

    // odmah sačuvaj u biblioteku (ili ažuriraj skriptu koja se menja)
    const editing = activeScriptId && savedScripts.some((x) => x.id === activeScriptId);
    if (editing || savedScripts.length < MAX_SAVED_SCRIPTS) {
      const id = editing ? activeScriptId : makeId();
      const entry = { id, name, roles: [...roles], savedAt: Date.now() };
      setSavedScripts((prev) =>
        editing ? prev.map((x) => (x.id === id ? entry : x)) : [entry, ...prev]
      );
      setActiveScriptId(id);
      setImportNotice(
        `Saved “${name}” with ${roles.length} characters to your scripts. Check the selection — press Update if you change anything.`
      );
    } else {
      setImportNotice(
        `Imported ${roles.length} characters from “${name}”, but your library is full (${MAX_SAVED_SCRIPTS}/${MAX_SAVED_SCRIPTS}). Delete a script to save this one, or press Use to play it now.`
      );
    }
    setImportOpen(false);
  };

  const runImport = async (file) => {
    setImportBusy(true);
    setImportError("");
    setImportProgress({ msg: "Starting…", pct: 0.01 });
    try {
      const result = await importScriptFile(file, (msg, pct) =>
        setImportProgress({ msg, pct: pct ?? 0 })
      );
      applyImport(result);
    } catch (err) {
      console.error(err);
      setImportError(
        err?.message?.startsWith("Unsupported")
          ? err.message
          : `Couldn't read that file. Check your internet connection (text recognition downloads on first use) and try again. (${err?.message || err})`
      );
    } finally {
      setImportBusy(false);
    }
  };

  const importFromJsonText = () => {
    try {
      applyImport(parseScriptJson(importJson));
      setImportJson("");
    } catch {
      setImportError("That doesn't look like valid script JSON.");
    }
  };

  // ---- FULLSCREEN ----
  const [isFs, setIsFs] = useState(() => !!document.fullscreenElement);
  useEffect(() => {
    const onChange = () => setIsFs(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  const showFsButton = canFullscreen() && !isInstalledApp();

  // ---- SHOW TO PLAYER ----
  const [showCardPicker, setShowCardPicker] = useState(false);
  const [cardDraft, setCardDraft] = useState(null);
  const [cardRoles, setCardRoles] = useState([]);
  const [cardText, setCardText] = useState("");
  const [cardDisplay, setCardDisplay] = useState(null);

  // ---- SCRIPT ROLES (almanac) ----
  const [showAlmanac, setShowAlmanac] = useState(false);
  const [almanacSearch, setAlmanacSearch] = useState("");

  // ---- SAVED CUSTOM SCRIPTS (max 10) ----
  const [savedScripts, setSavedScripts] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(SAVED_SCRIPTS_KEY)) || [];
    } catch {
      return [];
    }
  });
  const [activeScriptId, setActiveScriptId] = useState(
    () => localStorage.getItem(ACTIVE_SCRIPT_KEY) || null
  );
  const [scriptNameInput, setScriptNameInput] = useState("");
  const [confirmDeleteScript, setConfirmDeleteScript] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_SCRIPTS_KEY, JSON.stringify(savedScripts));
    } catch (e) {
      console.error("Failed to save scripts:", e);
    }
  }, [savedScripts]);

  useEffect(() => {
    if (activeScriptId) localStorage.setItem(ACTIVE_SCRIPT_KEY, activeScriptId);
    else localStorage.removeItem(ACTIVE_SCRIPT_KEY);
  }, [activeScriptId]);

  // Prikaz kartice igraču + zatvaranje
  const openCard = (preset, extra = {}) => {
    setCardDisplay({ ...preset, ...extra });
  };
  const closeCard = () => {
    setCardDisplay(null);
    setCardDraft(null);
    setCardRoles([]);
    setCardText("");
  };
  const pickCardPreset = (preset) => {
    if (preset.pick) {
      setCardDraft(preset);
      setCardRoles(preset.useBluffs ? bluffs.filter(Boolean) : []);
    } else if (preset.number || preset.custom) {
      setCardDraft(preset);
      setCardText("");
    } else {
      openCard(preset);
    }
  };
  const [customScriptRoles, setCustomScriptRoles] = useState(() => {
  const saved = localStorage.getItem("customScriptRoles");
  return saved ? JSON.parse(saved) : [];
});

const [customScriptDraft, setCustomScriptDraft] = useState([]);
useEffect(() => {
  localStorage.setItem(
    "customScriptRoles",
    JSON.stringify(customScriptRoles)
  );
}, [customScriptRoles]);

// ---- GAME AUTO-SAVE / RESTORE ----
const GAME_SAVE_KEY = "botc_game_save";
const isFirstMount = useRef(true);

useEffect(() => {
  try {
    const saved = localStorage.getItem(GAME_SAVE_KEY);
    if (!saved) return;
    const state = JSON.parse(saved);
    setScreen(state.screen ?? "menu");
    setScript(state.script ?? null);
    setSelectedRoles(state.selectedRoles ?? []);
    setGamePhase(state.gamePhase ?? "menu");
    setAssignedRoles(state.assignedRoles ?? []);
    setCurrentPlayer(state.currentPlayer ?? 0);
    setRevealed(state.revealed ?? false);
    setDrunkEnabled(state.drunkEnabled ?? 0);
    setMarionetteEnabled(state.marionetteEnabled ?? 0);
    setReminderPositions(state.reminderPositions ?? {});
    setTokenPositions(state.tokenPositions ?? {});
    setPlayerStatus(state.playerStatus ?? {});
    setJugglerMap(state.jugglerMap ?? {});
    setOracleMap(state.oracleMap ?? {});
    setMathematicianMap(state.mathematicianMap ?? {});
    setTemporaryRoles(state.temporaryRoles ?? []);
    setBluffs(state.bluffs ?? [null, null, null]);
    setTokenMark(state.tokenMark ?? {});
    setCustomReminders(state.customReminders ?? []);
    setDeletedReminders(state.deletedReminders ?? []);
    setReminderRoles(state.reminderRoles ?? []);
    setDeathMarks(state.deathMarks ?? []);
    setReminderAttach(state.reminderAttach ?? {});
  } catch (e) {
    console.error("Failed to restore saved game:", e);
  }
}, []);

useEffect(() => {
  if (isFirstMount.current) {
    isFirstMount.current = false;
    return;
  }
  const state = {
    screen,
    script,
    selectedRoles,
    gamePhase,
    assignedRoles,
    currentPlayer,
    revealed,
    drunkEnabled,
    marionetteEnabled,
    reminderPositions,
    tokenPositions,
    playerStatus,
    jugglerMap,
    oracleMap,
    mathematicianMap,
    temporaryRoles,
    bluffs,
    tokenMark,
    customReminders,
    deletedReminders,
    reminderRoles,
    deathMarks,
    reminderAttach,
  };
  localStorage.setItem(GAME_SAVE_KEY, JSON.stringify(state));
}, [
  screen,
  script,
  selectedRoles,
  gamePhase,
  assignedRoles,
  currentPlayer,
  revealed,
  drunkEnabled,
  marionetteEnabled,
  reminderPositions,
  tokenPositions,
  playerStatus,
  jugglerMap,
  oracleMap,
  mathematicianMap,
  temporaryRoles,
  bluffs,
  tokenMark,
  customReminders,
  deletedReminders,
  reminderRoles,
  deathMarks,
  reminderAttach,
]);


  const closeModal = () => {
  setSelectedRole(null);
  setShowAllRoles(false);
};

  const reminderKey = (name) => `reminder_${name}`;

// Zamenjuje rolu dodeljenu igraču na indeksu roleChangeIndex novom rolom,
  // čuvajući poziciju tokena na grimoaru (preseli poziciju sa starog na novi ključ).
  const applyRoleChange = (index, newRole, playerName, alignment = null) => {
  if (index === null || index === undefined || !newRole) return;

  setAssignedRoles((prev) => {
    const oldRole = prev[index];
    if (!oldRole) return prev;

    const next = [...prev];

    const instanceId = oldRole.id ?? oldRole.name;

    next[index] = {
      ...newRole,
      playerName: playerName,
      alignment: alignment || undefined,
      id: instanceId,
    };

    const oldKey = reminderKey(instanceId);
    const newKey = reminderKey(instanceId);

    setTokenPositions((prevPositions) => {
      if (!(oldKey in prevPositions)) return prevPositions;

      const updated = { ...prevPositions };
      updated[newKey] = updated[oldKey];

      if (oldKey !== newKey) delete updated[oldKey];

      return updated;
    });

    setReminderRoles((prevReminderRoles) =>
      prevReminderRoles.map((r) =>
        r.name === oldRole.name ? newRole : r
      )
    );

    return next;
  });

  setRoleChangeIndex(null);
  setRoleChangePick(null);
  setPlayerNameInput("");
};

  const roles =
    script === "TB"
      ? troubleBrewing
      : script === "BMR"
      ? badMoonRising
      : script === "SNV"
      ? sectsAndViolets
      : script === "CUSTOM"
      ? customScript
      : null;

  const flatRoles = roles ? Object.values(roles).flat() : [];
  const visibleRoles =
  script === "CUSTOM" && customScriptRoles.length > 0
    ? Object.fromEntries(
        Object.entries(customScript).map(([category, list]) => [
          category,
          list.filter((role) =>
            customScriptRoles.includes(role.name)
          ),
        ])
      )
    : roles;

const visibleFlatRoles = visibleRoles
  ? Object.values(visibleRoles).flat()
  : [];

  const menuBackground = b_snv;

  const tipTokena = 0;

  const gameBackground =
  script === "TB"
    ? b_tb
    : script === "BMR"
    ? b_bmr
    : script === "CUSTOM"
    ? b_custom // ili tvoj custom background ako imaš poseban
    : b_snv;
  // Ključevi tokena koji imaju prikačen death mark (mrtvi igrači)
  const getDeadKeys = () =>
    new Set(
      deathMarks
        .filter((mark) => mark.attachedTo)
        .map((mark) => mark.attachedTo)
    );

  // Gradi night order za "first" ili "other" noć na osnovu dodeljenih rola.
  // Svaki red: { special } ili { role, instances, dead, active, number }
  function buildNightOrder(kind) {
    if (!assignedRoles?.length) return [];

    const deadKeys = getDeadKeys();
    const byKey = {};
    assignedRoles.forEach((role) => {
      const k = norm(role.name);
      (byKey[k] = byKey[k] || []).push(role);
    });

    // Drunk i Marionette nisu na stolu kao tokeni, ali Marionette se budi prve noći
    if (marionetteEnabled === 1 && !byKey.marionette) {
      const m = flatRoles.find((r) => norm(r.name) === "marionette");
      if (m) byKey.marionette = [{ ...m, id: "__marionette" }];
    }

    const rows = [];
    let n = 0;

    NIGHT_ORDER[kind].forEach((k) => {
      if (k === "dusk" || k === "dawn") {
        rows.push({ special: k });
        return;
      }
      if (k === "minioninfo" || k === "demoninfo") {
        if (assignedRoles.length >= 7) rows.push({ special: k });
        return;
      }

      const instances = byKey[k];
      if (!instances) return;

      const allDead = instances.every((r) =>
        deadKeys.has(reminderKey(r.id ?? r.name))
      );
      const active = !allDead || WAKES_WHEN_DEAD.has(k);

      rows.push({
        role: instances[0],
        instances,
        dead: allDead,
        active,
        number: active ? ++n : null,
      });
    });

    return rows;
  }


// Ključ tokena igrača najbližeg tački (x, y), ako je unutar maxDist
function findTokenNear(x, y, maxDist) {
  let best = null;
  let bestDist = Infinity;
  assignedRoles.forEach((role) => {
    const k = reminderKey(role.id ?? role.name);
    const tp = tokenPositions[k];
    if (!tp) return;
    const d = Math.hypot(tp.x - x, tp.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = k;
    }
  });
  return bestDist <= maxDist ? best : null;
}

function isInsideTrash(x, y) {
  const trashWidth = 80;
  const trashHeight = 80;
  const margin = 15;

  return (
    x >= window.innerWidth - trashWidth - margin &&
    x <= window.innerWidth - margin &&
    y >= window.innerHeight - trashHeight - margin &&
    y <= window.innerHeight - margin
  );
}

function deleteDraggedItem(item) {
  if (!item.id) return;

  if (item.type === "assignedToken") {
    setAssignedRoles((prev) =>
      prev.filter((role) => reminderKey(role.id ?? role.name) !== item.id)
    );

    setTokenPositions((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });

    setPlayerStatus((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });

    // ukloni i death markove zakačene za obrisani token
    setDeathMarks((prev) =>
      prev.filter((mark) => mark.attachedTo !== item.id)
    );

    return;
  }

  if (item.type === "temporaryToken" || item.type === "reminder") {
    setReminderAttach((prev) => {
      if (!(item.id in prev)) return prev;
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
  }

  if (item.type === "temporaryToken") {
    setTemporaryRoles((prev) =>
      prev.filter((role) => role.id !== item.id)
    );

    setTokenPositions((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });

    return;
  }

  if (item.type === "reminder") {
    setDeletedReminders((prev) =>
      prev.includes(item.id) ? prev : [...prev, item.id]
    );

    setReminderPositions((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });

    setJugglerMap((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    setOracleMap((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    setMathematicianMap((prev) => {
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
  }
  if (item.type === "deathMark") {
  setDeathMarks((prev) =>
    prev.filter((mark) => mark.id !== item.id)
  );

  return;
}
}

const roleOrder = {
  Townsfolk: 0,
  Outsider: 1,
  Minion: 2,
  Demon: 3,
};

  function toggleRole(roleName) {
    setSelectedRoles((prev) =>
      prev.includes(roleName)
        ? prev.filter((r) => r !== roleName)
        : [...prev, roleName]
    );
  }

  // Izvlači bazno ime role iz kompozitnog ID-a (npr. "Imp__2" -> "Imp")
  const baseRoleName = (id) => id.replace(/__\d+$/, "");

  // Broj trenutno izabranih kopija date role (dozvoljava duplikate u CUSTOM skripti)
  const getSelectedRoleCount = (roleName) =>
    selectedRoles.filter((id) => baseRoleName(id) === roleName).length;

  // Dodaje jednu kopiju role (sledeći slobodan broj u ID-u)
  const addRoleSelection = (roleName) => {
    setSelectedRoles((prev) => {
      const count = prev.filter((id) => baseRoleName(id) === roleName).length;
      return [...prev, `${roleName}__${count + 1}`];
    });
  };

  // Uklanja poslednju dodatu kopiju role
  const removeRoleSelection = (roleName) => {
    setSelectedRoles((prev) => {
      const matching = prev.filter((id) => baseRoleName(id) === roleName);
      if (matching.length === 0) return prev;
      const lastId = matching[matching.length - 1];
      return prev.filter((id) => id !== lastId);
    });
  };

  function cycleMark(key) {
  setTokenMark((prev) => {
    const current = prev[key] || "white";

    const next =
      current === "white"
        ? "purple"
        : current === "purple"
        ? "black"
        : "white";

    return { ...prev, [key]: next };
  });
}
  function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

  useEffect(() => {
  function getPointerPosition(e) {
    if (e.touches?.length) {
      return {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    }

    if (e.changedTouches?.length) {
      return {
        x: e.changedTouches[0].clientX,
        y: e.changedTouches[0].clientY,
      };
    }

    return {
      x: e.clientX,
      y: e.clientY,
    };
  }

  function handleMove(e) {
  if (!dragging.id) return;

  setMoved(true);

  if (e.cancelable) e.preventDefault();

  const { x, y } = getPointerPosition(e);

  setOverTrash(isInsideTrash(x, y));

  if (dragging.type === "reminder") {
    setReminderPositions((prev) => ({
      ...prev,
      [dragging.id]: { x, y },
    }));
  }

  if (
    dragging.type === "assignedToken" ||
    dragging.type === "temporaryToken"
  ) {
    setTokenPositions((prev) => ({
      ...prev,
      [dragging.id]: { x, y },
    }));
  }

  if (dragging.type === "deathMark") {
    setDeathMarks((prev) =>
      prev.map((mark) =>
        mark.id === dragging.id
          ? {
              ...mark,
              x,
              y,
              attachedTo: null,
            }
          : mark
      )
    );
  }
}
  function stop(e) {
    if (!dragging.id) return;

    const { x, y } = getPointerPosition(e);

const isReminderDrag =
  dragging.type === "reminder" ||
  (dragging.type === "temporaryToken" &&
    temporaryRoles.some((r) => r.id === dragging.id && r.tipTokena === 1));

if (isInsideTrash(x, y)) {
  deleteDraggedItem(dragging);
} else if (isReminderDrag) {
  moveStampRef.current[dragging.id] = Date.now();
  delete layoutCacheRef.current.att[dragging.id];
  // zakači reminder za najbliži token (ili ga otkači ako je pušten daleko)
  const target = findTokenNear(x, y, 72);
  setReminderAttach((prev) => {
    const next = { ...prev };
    delete next[dragging.id];
    if (target) next[dragging.id] = target;
    return next;
  });
} else if (dragging.type === "deathMark") {
  let closestToken = null;
  let closestDistance = Infinity;

  assignedRoles.forEach((role) => {
    const tokenKey = reminderKey(role.id ?? role.name);
    const tokenPosition = tokenPositions[tokenKey];

    if (!tokenPosition) return;

    const dx = tokenPosition.x - x;
    const dy = tokenPosition.y - y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < closestDistance) {
      closestDistance = distance;
      closestToken = tokenKey;
    }
  });

  if (closestToken && closestDistance <= 65) {
    setDeathMarks((prev) =>
      prev.map((mark) =>
        mark.id === dragging.id
          ? {
              ...mark,
              attachedTo: closestToken,
            }
          : mark
      )
    );
  }
}

    setDragging({ id: null, type: null });
    setMoved(false);
    setOverTrash(false);
  }

  window.addEventListener("mousemove", handleMove);
  window.addEventListener("mouseup", stop);
  window.addEventListener("touchmove", handleMove, {
    passive: false,
  });
  window.addEventListener("touchend", stop);

  return () => {
    window.removeEventListener("mousemove", handleMove);
    window.removeEventListener("mouseup", stop);
    window.removeEventListener("touchmove", handleMove);
    window.removeEventListener("touchend", stop);
  };
}, [dragging]);

  // 🔴 GLOBAL BODY LOCK (fix scroll + black edges)
  useEffect(() => {
    if (gamePhase === "game") {
      document.documentElement.style.overflow = "hidden";
      document.body.style.overflow = "hidden";
    } else {
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
    }
  }, [gamePhase]);


useEffect(() => {
  if (gamePhase !== "game") return;
  if (!assignedRoles.length) return;

const cx = window.innerWidth / 2;
const cy = window.innerHeight * 0.47;

const rx = window.innerWidth * 0.38;
const ry = window.innerHeight * 0.30;

const twoPi = Math.PI * 2;
const deltaTheta = 0.001;

function computeDpt(r1, r2, theta) {
  const sin = Math.pow(r1 * Math.sin(theta), 2);
  const cos = Math.pow(r2 * Math.cos(theta), 2);
  return Math.sqrt(sin + cos);
}

// 1. izračunaj obim elipse (aproksimacija)
let circ = 0;
for (let theta = 0; theta < twoPi; theta += deltaTheta) {
  circ += computeDpt(rx, ry, theta);
}

// 2. broj tačaka
const n = assignedRoles.length;
const segment = circ / n;

let positions = {};

let run = 0;
let nextPoint = 0;

// start od dna (Math.PI / 2)
let theta = Math.PI / 2;

for (let i = 0; i < Math.floor(twoPi / deltaTheta); i++) {
  theta += deltaTheta;

  const d = computeDpt(rx, ry, theta);
  run += d;

  if (run >= nextPoint * segment) {
    const x = cx + rx * Math.cos(theta);
    const y = cy + ry * Math.sin(theta);

    const role = assignedRoles[nextPoint];
    if (role) {
      positions[reminderKey(role.id ?? role.name)] = { x, y };
    }

    nextPoint++;
    if (nextPoint >= n) break;
  }
}

  setTokenPositions((prev) => {
  const next = { ...prev };

  Object.entries(positions).forEach(([key, position]) => {
    if (!next[key]) {
      next[key] = position;
    }
  });

  return next;
});
}, [gamePhase, assignedRoles]);

  // ---------------- GAME SCREEN ----------------
if (gamePhase === "game") {
  if (!assignedRoles || assignedRoles.length === 0) {
  return (
    <div className="screen">
      <div className="screen-center">
        <h1 className="title-lg">No roles assigned</h1>
        <button
          className="btn btn--gold"
          onClick={() => {
            localStorage.removeItem("botc_game_save");
            setGamePhase("menu");
            setScreen("menu");
          }}
        >
          Back to menu
        </button>
      </div>
    </div>
  );
}
  const reminders = [];

  const cycleStatus = (key) => {
  setPlayerStatus((prev) => {
    const current = prev[key] || "alive";

    const next =
      current === "alive"
        ? "dead_vote"
        : current === "dead_vote"
        ? "dead_no_vote"
        : "alive";

    return { ...prev, [key]: next };
  });
};

  const hasRole = (name) =>
  reminderRoles.some((r) => norm(r.name) === norm(name));

  if (script === "TB" || script === "CUSTOM") {
  if (hasRole("Butler"))
    reminders.push({
      role: flatRoles.find((r) => r.name === "Butler"),
      text: "MASTER",
    });

  if (drunkEnabled === 1)
    reminders.push({
      role: {
        name: "Drunk",
        icon: drunkIcon,
      },
      text: "IS THE DRUNK",
    });

  if (hasRole("Fortune Teller"))
    reminders.push({
      role: flatRoles.find((r) => r.name === "Fortune Teller"),
      text: "RED HERRING",
    });

  if (hasRole("Investigator")) {
    reminders.push(
      {
        role: flatRoles.find((r) => r.name === "Investigator"),
        text: "MINION",
      },
      {
        role: flatRoles.find((r) => r.name === "Investigator"),
        text: "WRONG",
      }
    );
  }

  if (hasRole("Librarian")) {
    reminders.push(
      {
        role: flatRoles.find((r) => r.name === "Librarian"),
        text: "OUTSIDER",
      },
      {
        role: flatRoles.find((r) => r.name === "Librarian"),
        text: "WRONG",
      }
    );
  }

  if (hasRole("Monk"))
    reminders.push({
      role: flatRoles.find((r) => r.name === "Monk"),
      text: "SAFE",
    });

  if (hasRole("Slayer"))
    reminders.push({
      role: flatRoles.find((r) => r.name === "Slayer"),
      text: "NO ABILITY",
    });

  if (hasRole("Undertaker"))
    reminders.push({
      role: flatRoles.find((r) => r.name === "Undertaker"),
      text: "DIED TODAY",
    });

  if (hasRole("Virgin"))
    reminders.push({
      role: flatRoles.find((r) => r.name === "Virgin"),
      text: "NO ABILITY",
    });

  if (hasRole("Washerwoman")) {
    reminders.push(
      {
        role: flatRoles.find((r) => r.name === "Washerwoman"),
        text: "TOWNSFOLK",
      },
      {
        role: flatRoles.find((r) => r.name === "Washerwoman"),
        text: "WRONG",
      }
    );
  }

  if (hasRole("Poisoner"))
    reminders.push({
      role: flatRoles.find((r) => r.name === "Poisoner"),
      text: "POISONED",
    });

  if (hasRole("Scarlet Woman"))
    reminders.push({
      role: flatRoles.find((r) => r.name === "Scarlet Woman"),
      text: "IS THE DEMON",
    });
}

if (script === "BMR" || script === "CUSTOM") {
  const getRole = (name) =>
    badMoonRising.townsfolk
      .concat(badMoonRising.outsiders)
      .concat(badMoonRising.minions)
      .concat(badMoonRising.demon)
      .find((r) => r.name === name);

  const addReminder = (roleName, text, uniqueName = null) => {
    const role = getRole(roleName);
    if (!role) return;

    reminders.push({
      role: {
        ...role,
        name: uniqueName || role.name,
        description: role.description || "",
      },
      text,
    });
  };

  // COURTIER
  if (hasRole("Courtier")) {
    addReminder("Courtier", "DRUNK 1", "Courtier Drunk 1");
    addReminder("Courtier", "DRUNK 2", "Courtier Drunk 2");
    addReminder("Courtier", "DRUNK 3", "Courtier Drunk 3");
    addReminder("Courtier", "NO ABILITY", "Courtier No Ability");
  }

  // EXORCIST
  if (hasRole("Exorcist"))
    addReminder("Exorcist", "CHOSEN");

  // FOOL
  if (hasRole("Fool"))
    addReminder("Fool", "NO ABILITY");

  // GAMBLER
  if (hasRole("Gambler"))
    addReminder("Gambler", "DEAD");

  // GOON
  if (hasRole("Goon"))
    addReminder("Goon", "DRUNK");

  // GOSSIP
  if (hasRole("Gossip"))
    addReminder("Gossip", "DEAD");

  // GRANDMOTHER
  if (hasRole("Grandmother")) {
    addReminder("Grandmother", "DEAD", "Grandmother Dead");
    addReminder("Grandmother", "GRANDCHILD", "Grandmother Grandchild");
  }

  // INNKEEPER
  if (hasRole("Innkeeper")) {
    addReminder("Innkeeper", "SAFE", "Innkeeper Safe 1");
    addReminder("Innkeeper", "SAFE", "Innkeeper Safe 2");
    addReminder("Innkeeper", "DRUNK", "Innkeeper Drunk");
  }

  // LUNATIC
  if (hasRole("Lunatic")) {
    addReminder("Lunatic", "CHOSEN", "Lunatic Chosen 1");
    addReminder("Lunatic", "CHOSEN", "Lunatic Chosen 2");
    addReminder("Lunatic", "CHOSEN", "Lunatic Chosen 3");
  }

  // MINSTREL
  if (hasRole("Minstrel"))
    addReminder("Minstrel", "EVERYONE IS DRUNK");

  // MOONCHILD
  if (hasRole("Moonchild"))
    addReminder("Moonchild", "DEAD");

  // PROFESSOR
  if (hasRole("Professor")) {
    addReminder("Professor", "NO ABILITY", "Professor No Ability");
    addReminder("Professor", "ALIVE", "Professor Alive");
  }

  // SAILOR
  if (hasRole("Sailor"))
    addReminder("Sailor", "DRUNK");

  // TEA LADY
  if (hasRole("Tea Lady")) {
    addReminder("Tea Lady", "CANNOT DIE", "Tea Lady Cannot Die 1");
    addReminder("Tea Lady", "CANNOT DIE", "Tea Lady Cannot Die 2");
  }

  // TINKER
  if (hasRole("Tinker"))
    addReminder("Tinker", "DEAD");

  // ASSASSIN
  if (hasRole("Assassin")) {
    addReminder("Assassin", "NO ABILITY", "Assassin No Ability");
    addReminder("Assassin", "DEAD", "Assassin Dead");
  }

  // DEVIL'S ADVOCATE
  if (hasRole("Devil's Advocate"))
    addReminder("Devil's Advocate", "SURVIVES EXECUTION");

  // GODFATHER
  if (hasRole("Godfather")) {
    addReminder("Godfather", "DEAD", "Godfather Dead");
    addReminder("Godfather", "DIED TODAY", "Godfather Died Today");
  }

  // PO
  if (hasRole("Po")) {
    addReminder("Po", "3 ATTACKS", "Po 3 Attacks");
    addReminder("Po", "DEAD", "Po Dead 1");
    addReminder("Po", "DEAD", "Po Dead 2");
    addReminder("Po", "DEAD", "Po Dead 3");
  }

  // PUKKA
  if (hasRole("Pukka")) {
    addReminder("Pukka", "DEAD", "Pukka Dead");
    addReminder("Pukka", "POISONED", "Pukka Poisoned 1");
  }

  // SHABALOTH
  if (hasRole("Shabaloth")) {
    addReminder("Shabaloth", "ALIVE", "Shabaloth Alive");
    addReminder("Shabaloth", "DEAD", "Shabaloth Dead 1");
    addReminder("Shabaloth", "DEAD", "Shabaloth Dead 2");
  }

  // ZOMBUUL
  if (hasRole("Zombuul")) {
    addReminder("Zombuul", "DEAD", "Zombuul Dead");
    addReminder("Zombuul", "DIED TODAY", "Zombuul Died Today");
  }
}

if (script === "SNV" || script === "CUSTOM") {
  const getRole = (name) =>
    sectsAndViolets.townsfolk
      .concat(sectsAndViolets.outsiders)
      .concat(sectsAndViolets.minions)
      .concat(sectsAndViolets.demon)
      .find((r) => r.name === name);

  const pushRole = (role, text) => {
    reminders.push({
      role: {
        ...role,
        description: role?.description || "",
      },
      text,
    });
  };

  const pushCounter = (roleName) => {
    const r = getRole(roleName);
    const key = reminderKey(roleName);
    const value = jugglerMap[key] ?? 0;

    reminders.push({
      role: {
        ...r,
        description: r?.description || "",
      },
      text: String(value),
      isCounter: true,
    });
  };

  // ARTIST
  if (hasRole("Artist"))
    pushRole(getRole("Artist"), "NO ABILITY");

  // BARBER
  if (hasRole("Barber"))
    pushRole(getRole("Barber"), "HAIRCUTS TONIGHT");

  // CERENOVUS
  if (hasRole("Cerenovus"))
    pushRole(getRole("Cerenovus"), "MAD");

  // EVIL TWIN
  if (hasRole("Evil Twin"))
    pushRole(getRole("Evil Twin"), "TWIN");

  // FANG GU
  if (hasRole("Fang Gu")) {
    const r = getRole("Fang Gu");

    pushRole(r, "DEAD");
    pushRole(r, "ONCE");
  }

  // FLOWERGIRL
  if (hasRole("Flowergirl")) {
    const r = getRole("Flowergirl");

    pushRole(r, "DEMON VOTED");
    pushRole(r, "DEMON NOT VOTED");
  }

  // NO DASHII
  if (hasRole("No Dashii")) {
    const r = getRole("No Dashii");

    pushRole(r, "DEAD");
    pushRole(r, "POISONED");
    pushRole(r, "POISONED");
  }

  // PHILOSOPHER
  if (hasRole("Philosopher")) {
    const r = getRole("Philosopher");

    pushRole(r, "DRUNK");
    pushRole(r, "IS THE PHILOSOPHER");
  }

  // SEAMSTRESS
  if (hasRole("Seamstress"))
    pushRole(getRole("Seamstress"), "NO ABILITY");

  // SNAKE CHARMER
  if (hasRole("Snake Charmer"))
    pushRole(getRole("Snake Charmer"), "POISONED");

  // SWEETHEART
  if (hasRole("Sweetheart"))
    pushRole(getRole("Sweetheart"), "DRUNK");

  // TOWN CRIER
  if (hasRole("Town Crier")) {
    const r = getRole("Town Crier");

    pushRole(r, "MINION NOMINATED");
    pushRole(r, "MINION NOT NOMINATED");
  }

  // VIGORMORTIS
  if (hasRole("Vigormortis")) {
    const r = getRole("Vigormortis");

    pushRole(r, "DEAD");
    pushRole(r, "HAS ABILITY");
    pushRole(r, "POISONED");
  }

  // VORTOX
  if (hasRole("Vortox"))
    pushRole(getRole("Vortox"), "DEAD");

  // WITCH
  if (hasRole("Witch"))
    pushRole(getRole("Witch"), "CURSED");

  // JUGGLER — COUNTER 0–5
if (hasRole("Juggler")) {
  const r = getRole("Juggler");
  const key = reminderKey("Juggler");

  const value = jugglerMap[key] ?? 0;

  reminders.push({
    role: {
      ...r,
      description: r?.description || "",
    },
    text: String(value),
    isCounter: true,
  });
}

// MATHEMATICIAN — COUNTER 0–5
if (hasRole("Mathematician")) {
  const r = getRole("Mathematician");
  const key = reminderKey("Mathematician");

  const value = mathematicianMap[key] ?? 0;

  reminders.push({
    role: {
      ...r,
      description: r?.description || "",
    },
    text: String(value),
    isCounter: true,
  });
}

// ORACLE — COUNTER 0–5
if (hasRole("Oracle")) {
  const r = getRole("Oracle");
  const key = reminderKey("Oracle");

  const value = oracleMap[key] ?? 0;

  reminders.push({
    role: {
      ...r,
      description: r?.description || "",
    },
    text: String(value),
    isCounter: true,
  });
}

}

if (script === "CUSTOM") {
  const getRole = (name) =>
    flatRoles.find((r) => norm(r.name) === norm(name));

  const addReminder = (roleName, text, uniqueName = null) => {
    const role = getRole(roleName);
    if (!role) return;

    reminders.push({
      role: {
        ...role,
        name: uniqueName || role.name,
        description: role.description || "",
      },
      text,
    });
  };

  // ACROBAT
  if (hasRole("Acrobat")) {
    addReminder("Acrobat", "CHOSEN", "Acrobat Chosen");
    addReminder("Acrobat", "DEAD", "Acrobat Dead");
  }

  // ALCHEMIST
  if (hasRole("Alchemist"))
    addReminder("Alchemist", "IS THE ALCHEMIST");

  // AMNESIAC
  if (hasRole("Amnesiac")){
    addReminder("Amnesiac", "?");
    addReminder("Amnesiac", "?");
    addReminder("Amnesiac", "?");
  }

  // BALLOONIST
  if (hasRole("Balloonist")){
    addReminder("Balloonist", "Seen Demon");
    addReminder("Balloonist", "Seen Minion");
    addReminder("Balloonist", "Seen Outsider");
    addReminder("Balloonist", "Seen Townsfolk");
  }

  // BANSHEE
  if (hasRole("Banshee"))
    addReminder("Banshee", "HAS ABILITY");

  // BOUNTY HUNTER
  if (hasRole("Bounty Hunter"))
    addReminder("Bounty Hunter", "KNOW");

  // CANNIBAL
  if (hasRole("Cannibal")) {
    addReminder("Cannibal", "LUNCH", "Cannibal Lunch");
    addReminder("Cannibal", "POISONED", "Cannibal Poisoned");
  }

  // ENGINEER
  if (hasRole("Engineer"))
    addReminder("Engineer", "NO ABILITY");

  // FISHERMAN
  if (hasRole("Fisherman"))
    addReminder("Fisherman", "NO ABILITY");

  // HUNTSMAN
  if (hasRole("Huntsman"))
    addReminder("Huntsman", "NO ABILITY");

  // KNIGHT
  if (hasRole("Knight")){
    addReminder("Knight", "KNOW");
  addReminder("Knight", "KNOW");
  }
  // LYCANTHROPE
  if (hasRole("Lycanthrope")) {
    addReminder("Lycanthrope", "DEAD", "Lycanthrope Dead");
    addReminder("Lycanthrope", "FAUX PAW", "Lycanthrope Faux Paw");
  }

  // NIGHTWATCHMAN
  if (hasRole("Nightwatchman"))
    addReminder("Nightwatchman", "NO ABILITY");

  // NOBLE
  if (hasRole("Noble"))
    addReminder("Noble", "KNOW");

  // PIXIE
  if (hasRole("Pixie")) {
    addReminder("Pixie", "MAD", "Pixie Mad");
    addReminder("Pixie", "HAS ABILITY", "Pixie Has Ability");
  }

  // POPPY GROWER
  if (hasRole("Poppy Grower"))
    addReminder("Poppy Grower", "EVIL WAKES");

  // PREACHER
  if (hasRole("Preacher")){
    addReminder("Preacher", "NO ABILITY");
    addReminder("Preacher", "NO ABILITY");
    addReminder("Preacher", "NO ABILITY");
  }

  // PRINCESS
  if (hasRole("Princess"))
    addReminder("Princess", "DOESN'T ACT");

  // STEWARD
  if (hasRole("Steward"))
    addReminder("Steward", "KNOW");

  // VILLAGE IDIOT
  if (hasRole("Village Idiot"))
    addReminder("Village Idiot", "DRUNK");

  // DAMSEL
  if (hasRole("Damsel"))
    addReminder("Damsel", "GUESS USED");

  // GOLEM
  if (hasRole("Golem"))
    addReminder("Golem", "MAY NOT NOMINATE");

  // HATTER
  if (hasRole("Hatter"))
    addReminder("Hatter", "TEA PARTY TONIGHT");

  // HERMIT
  if (hasRole("Hermit")) {
    addReminder("Hermit", "1", "Hermit 1");
    addReminder("Hermit", "2", "Hermit 2");
    addReminder("Hermit", "3", "Hermit 3");
  }

  // OGRE
  if (hasRole("Ogre"))
    addReminder("Ogre", "FRIEND");

  // PLAGUE DOCTOR
  if (hasRole("Plague Doctor"))
    addReminder("Plague Doctor", "STORYTELLER ABILITY");

  // PUZZLEMASTER
  if (hasRole("Puzzlemaster")) {
    addReminder("Puzzlemaster", "DRUNK", "Puzzlemaster Drunk");
    addReminder(
      "Puzzlemaster",
      "GUESS USED",
      "Puzzlemaster Guess Used"
    );
  }

  // FEARMONGER
  if (hasRole("Fearmonger"))
    addReminder("Fearmonger", "FEAR");

  // GOBLIN
  if (hasRole("Goblin"))
    addReminder("Goblin", "CLAIMED");

  // HARPY
  if (hasRole("Harpy")) {
    addReminder("Harpy", "MAD", "Harpy Mad");
    addReminder("Harpy", "2ND", "Harpy 2nd");
  }

  // MARIONETTE
  if (marionetteEnabled === 1)
    addReminder("Marionette", "IS THE MARIONETTE");

  // MEZEPHELES
  if (hasRole("Mezepheles")) {
    addReminder("Mezepheles", "TURNS EVIL", "Mezepheles Turns Evil");
    addReminder("Mezepheles", "NO ABILITY", "Mezepheles No Ability");
  }

  // ORGAN GRINDER
  if (hasRole("Organ Grinder")) {
    addReminder(
      "Organ Grinder",
      "ABOUT TO DIE",
      "Organ Grinder About To Die"
    );

    addReminder(
      "Organ Grinder",
      "DRUNK",
      "Organ Grinder Drunk"
    );
  }

  // SUMMONER
  if (hasRole("Summoner")) {
    addReminder("Summoner", "NIGHT 1", "Summoner Night 1");
    addReminder("Summoner", "NIGHT 2", "Summoner Night 2");
    addReminder("Summoner", "NIGHT 3", "Summoner Night 3");
  }

  // WIDOW
  if (hasRole("Widow")) {
    addReminder("Widow", "KNOW", "Widow Know");
    addReminder("Widow", "POISONED", "Widow Poisoned");
  }

  // WIZARD
  if (hasRole("Wizard"))
    addReminder("Wizard", "?");

  // XAAN
  if (hasRole("Xaan")) {
    addReminder("Xaan", "NIGHT 0", "Xaan Night 0");
    addReminder("Xaan", "NIGHT 1", "Xaan Night 1");
    addReminder("Xaan", "NIGHT 2", "Xaan Night 2");
    addReminder("Xaan", "NIGHT 3", "Xaan Night 3");
    addReminder("Xaan", "NIGHT 4", "Xaan Night 4");
  }

  // AL-HADIKHIA
  if (hasRole("Al-Hadikhia")) {
    addReminder("Al-Hadikhia", "1", "Al-Hadikhia 1");
    addReminder("Al-Hadikhia", "2", "Al-Hadikhia 2");
    addReminder("Al-Hadikhia", "3", "Al-Hadikhia 3");
  }

  // KAZALI
  if (hasRole("Kazali"))
    addReminder("Kazali", "DEAD");

  // LEGION
  if (hasRole("Legion")) {
    addReminder("Legion", "DEAD", "Legion Dead");
    addReminder("Legion", "ABOUT TO DIE", "Legion About To Die");
  }

  // LEVIATHAN
  if (hasRole("Leviathan")) {
    addReminder("Leviathan", "DAY 1", "Leviathan Day 1");
    addReminder("Leviathan", "DAY 2", "Leviathan Day 2");
    addReminder("Leviathan", "DAY 3", "Leviathan Day 3");
    addReminder("Leviathan", "DAY 4", "Leviathan Day 4");
    addReminder("Leviathan", "DAY 5", "Leviathan Day 5");

    addReminder(
      "Leviathan",
      "GOOD PLAYER EXECUTED",
      "Leviathan Good Player Executed"
    );
  }

  // LIL' MONSTA
  if (hasRole("Lil' Monsta")) {
    addReminder("Lil' Monsta", "IS THE DEMON", "Lil Monsta Is The Demon");
    addReminder("Lil' Monsta", "DEAD", "Lil Monsta Dead");
  }

  // LLEECH
  if (hasRole("Lleech")) {
    addReminder("Lleech", "POISONED", "Lleech Poisoned");
    addReminder("Lleech", "DEAD", "Lleech Dead");
  }

  // LORD OF TYPHON
  if (hasRole("Lord of Typhon"))
    addReminder("Lord of Typhon", "DEAD");

  // OJO
  if (hasRole("Ojo"))
    addReminder("Ojo", "DEAD");

  // RIOT
  if (hasRole("Riot")) {
    addReminder("Riot", "DAY 1", "Riot Day 1");
    addReminder("Riot", "DAY 2", "Riot Day 2");
    addReminder("Riot", "DAY 3", "Riot Day 3");
  }

  // YAGGABABBLE
  if (hasRole("Yaggababble"))
    addReminder("Yaggababble", "DEAD");
}

  const cx = window.innerWidth / 2;
  const cy = window.innerHeight * 0.47;
  const reminderRadius = 70;

  const firstRows = buildNightOrder("first");
  const otherRows = buildNightOrder("other");

  const firstNightNumbers = {};
  firstRows.forEach((r) => {
    if (r.role && r.number) firstNightNumbers[r.role.name] = r.number;
  });
  const otherNightNumbers = {};
  otherRows.forEach((r) => {
    if (r.role && r.number) otherNightNumbers[r.role.name] = r.number;
  });

  const deadKeys = getDeadKeys();
  const players = assignedRoles.map((role, index) => {
    const key = reminderKey(role.id ?? role.name);
    return {
      role,
      key,
      index,
      dead: deadKeys.has(key),
      evil: isEvilPlayer(role),
    };
  });
  const aliveCount = players.filter((p) => !p.dead).length;
  const deadCount = players.length - aliveCount;
  const votesNeeded = Math.ceil(aliveCount / 2);
  const ghostVotesLeft = players.filter(
    (p) => p.dead && playerStatus[p.key] !== "dead_no_vote"
  ).length;

  const newId = () =>
    crypto?.randomUUID?.() ?? `${Date.now()}_${Math.random()}`;

  // ---------- REMINDER LAYOUT ----------
  const reminderItems = reminders
    .map((reminder, i) => ({
      ...reminder,
      reminderId: `${reminder.role?.name}-${i}`,
      originalIndex: i,
    }))
    .filter((reminder) => !deletedReminders.includes(reminder.reminderId));

  const tempReminderIds = temporaryRoles
    .filter((r) => r.tipTokena === 1)
    .map((r) => r.id);
  const existingReminderIds = new Set([
    ...reminderItems.map((r) => r.reminderId),
    ...tempReminderIds,
  ]);
  const playerKeySet = new Set(players.map((p) => p.key));

  // grupiši zakačene remindere po tokenu (redosled = redosled kačenja)
  const attachGroups = {};
  Object.entries(reminderAttach).forEach(([rid, tk]) => {
    if (!existingReminderIds.has(rid) || !playerKeySet.has(tk)) return;
    if (dragging.id === rid) return;
    (attachGroups[tk] = attachGroups[tk] || []).push(rid);
  });

  // ---------- RASPORED BEZ PREKLAPANJA (STABILAN) ----------
  // Pravila:
  //  - tokeni su fiksne prepreke
  //  - ono što već stoji ostaje na svom mestu (keš / sačuvana pozicija)
  //  - ako je mesto zauzeto, pomera se onaj reminder koji je POSLEDNJI pomeren,
  //    i to na najbliže slobodno mesto (ne preko stola)
  const VIEW_W = window.innerWidth;
  const VIEW_H = window.innerHeight;
  const TOKEN_R = 41;
  const ATT_R = 25;
  const LOOSE_R = 33;
  const GAP = 3;

  const obstacles = [];
  players.forEach((pl) => {
    const tp = tokenPositions[pl.key];
    if (tp) obstacles.push({ x: tp.x, y: tp.y, r: TOKEN_R });
  });
  temporaryRoles.forEach((r) => {
    if (r.tipTokena === 1 || r.id === dragging.id) return;
    const tp = tokenPositions[r.id];
    if (tp) obstacles.push({ x: tp.x, y: tp.y, r: TOKEN_R });
  });

  const outOfView = (x, y, r) =>
    x - r < 4 || x + r > VIEW_W - 4 || y - r < 64 || y + r > VIEW_H - 100;
  const isFree = (x, y, r) =>
    !outOfView(x, y, r) &&
    obstacles.every((o) => Math.hypot(o.x - x, o.y - y) >= o.r + r + GAP);

  // najbliže slobodno mesto oko tačke (spirala)
  const nearestFree = (px, py, r) => {
    if (isFree(px, py, r)) return { x: px, y: py };
    for (let rad = 8; rad <= 420; rad += 8) {
      const count = Math.max(6, Math.floor((2 * Math.PI * rad) / 10));
      for (let k = 0; k < count; k++) {
        const ang = (k / count) * Math.PI * 2;
        const x = px + Math.cos(ang) * rad;
        const y = py + Math.sin(ang) * rad;
        if (isFree(x, y, r)) return { x, y };
      }
    }
    return { x: px, y: py };
  };

  const stamp = moveStampRef.current;
  const attCache = layoutCacheRef.current.att;
  const nextAttCache = {};
  const placedPos = {};
  const attachedPos = {};
  const tk = (key) => tokenPositions[key];

  // svi reminderi koje treba rasporediti
  const layoutItems = [];
  players.forEach((pl) => {
    (attachGroups[pl.key] || []).forEach((rid) =>
      layoutItems.push({ rid, kind: "att", tk: pl.key })
    );
  });
  const tempIdSet = new Set(tempReminderIds);
  [...existingReminderIds].forEach((rid) => {
    if (rid === dragging.id) return;
    if (layoutItems.some((it) => it.rid === rid)) return;
    const stored = tempIdSet.has(rid) ? tokenPositions[rid] : reminderPositions[rid];
    layoutItems.push({ rid, kind: "loose", stored, temp: tempIdSet.has(rid) });
  });

  // prioritet: stabilni (već imaju mesto) pre novih; stariji potezi pre novijih
  const isStable = (it) =>
    it.kind === "att" ? attCache[it.rid]?.tk === it.tk : Boolean(it.stored);
  layoutItems.sort(
    (i1, i2) =>
      (isStable(i2) ? 1 : 0) - (isStable(i1) ? 1 : 0) ||
      (stamp[i1.rid] || 0) - (stamp[i2.rid] || 0)
  );

  layoutItems.forEach((it) => {
    if (it.kind === "att") {
      const tp = tk(it.tk);
      if (!tp) return;
      let spot = null;
      const c = attCache[it.rid];
      if (c && c.tk === it.tk) {
        const x = tp.x + c.dx;
        const y = tp.y + c.dy;
        if (isFree(x, y, ATT_R)) spot = { x, y };
      }
      if (!spot) {
        const dx = cx - tp.x;
        const dy = cy - tp.y;
        const base = Math.hypot(dx, dy) < 1 ? Math.PI / 2 : Math.atan2(dy, dx);
        outer: for (const radius of [TOKEN_R + ATT_R + GAP + 1, 118, 166, 214]) {
          const step = (2 * ATT_R + GAP) / radius;
          const count = Math.floor((2 * Math.PI) / step);
          for (let k = 0; k < count; k++) {
            const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step;
            const x = tp.x + Math.cos(base + off) * radius;
            const y = tp.y + Math.sin(base + off) * radius;
            if (isFree(x, y, ATT_R)) {
              spot = { x, y };
              break outer;
            }
          }
        }
        if (!spot) {
          const radius = TOKEN_R + ATT_R + GAP + 1;
          spot = { x: tp.x + Math.cos(base) * radius, y: tp.y + Math.sin(base) * radius };
        }
      }
      attachedPos[it.rid] = { x: spot.x, y: spot.y, from: tp };
      placedPos[it.rid] = spot;
      nextAttCache[it.rid] = { tk: it.tk, dx: spot.x - tp.x, dy: spot.y - tp.y };
      obstacles.push({ x: spot.x, y: spot.y, r: ATT_R });
    } else {
      // slobodni reminderi ostaju TAČNO gde su spušteni (smeju da se dodiruju/preklapaju);
      // samo novi, nikad postavljeni reminderi dobijaju automatsko mesto u centru
      const spot = it.stored
        ? { x: it.stored.x, y: it.stored.y }
        : nearestFree(cx, cy, LOOSE_R);
      placedPos[it.rid] = spot;
      obstacles.push({ x: spot.x, y: spot.y, r: LOOSE_R });
    }
  });

  layoutCacheRef.current.att = { ...attCache, ...nextAttCache };
  // pozicije slobodnih remindera koje treba upisati u stanje (da ostanu stabilne)
  layoutCacheRef.current.loose = Object.fromEntries(
    layoutItems
      .filter((it) => it.kind === "loose" && placedPos[it.rid])
      .filter(
        (it) =>
          !it.stored ||
          Math.hypot(it.stored.x - placedPos[it.rid].x, it.stored.y - placedPos[it.rid].y) > 0.5
      )
      .map((it) => [it.rid, { ...placedPos[it.rid], temp: it.temp }])
  );

  const reminderPosFor = (rid, stored) => {
    if (dragging.id === rid && stored) return stored;
    return placedPos[rid] || stored || { x: cx, y: cy };
  };

  // token koji svetli kao meta dok se reminder prevlači
  const draggingReminder =
    dragging.id && existingReminderIds.has(dragging.id) ? dragging.id : null;
  let dropTarget = null;
  if (draggingReminder) {
    const dp = tempReminderIds.includes(draggingReminder)
      ? tokenPositions[draggingReminder]
      : reminderPositions[draggingReminder];
    if (dp) dropTarget = findTokenNear(dp.x, dp.y, 72);
  }
  const animateAttached = !dragging.id || dragging.type === "reminder" || draggingReminder;

  // Ubij / oživi igrača (dodaje ili skida death mark sa tokena)
  const toggleDeath = (key) => {
    if (deadKeys.has(key)) {
      setDeathMarks((prev) => prev.filter((m) => m.attachedTo !== key));
      setPlayerStatus((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    } else {
      const pos = tokenPositions[key] || { x: cx, y: cy };
      setDeathMarks((prev) => [
        ...prev,
        { id: newId(), x: pos.x, y: pos.y, attachedTo: key },
      ]);
    }
  };

  const toggleGhostVote = (key) =>
    setPlayerStatus((prev) => ({
      ...prev,
      [key]: prev[key] === "dead_no_vote" ? "dead_vote" : "dead_no_vote",
    }));

  const startDeathDrag = (x, y) => {
    const id = newId();
    setDeathMarks((prev) => [...prev, { id, x, y, attachedTo: null }]);
    setDragging({ id, type: "deathMark" });
    setMoved(false);
  };

  const endGame = () => {
    localStorage.removeItem("botc_game_save");
    setConfirmEnd(false);
    setMenuOpen(false);
    setGamePhase("menu");
    setScreen("menu");
    setScript(null);
    setSelectedRoles([]);
    setAssignedRoles([]);
    setReminderRoles([]);
    setDeletedReminders([]);
    setTemporaryRoles([]);
    setDeathMarks([]);
    setReminderAttach({});
    setPlayerStatus({});
    setBluffs([null, null, null]);
    setCurrentPlayer(0);
    setRevealed(false);
    setTokenPositions({});
    setReminderPositions({});
    setDragging({ id: null, type: null });
  };

  const createTemporary = (tip) => {
    const id = newId();
    setTemporaryRoles((prev) => [
      ...prev,
      { id, baseRole: selectedRole, label: customPrompt, tipTokena: tip },
    ]);
    setTokenPositions((prev) => ({
      ...prev,
      [id]: { x: window.innerWidth / 2, y: window.innerHeight / 2 },
    }));
    setShowPromptMenu(false);
    setShowAllRoles(false);
    setSelectedRole(null);
  };

  const sheetImage =
    script === "TB"
      ? tbSheet
      : script === "BMR"
      ? bmrSheet
      : script === "SNV"
      ? snvSheet
      : null;

  const menuItems = [
    {
      icon: "moon",
      label: "Night Order",
      sub: "First night & other nights",
      action: () => setShowNightOrder(true),
    },
    {
      icon: "eye",
      label: "Show to Player",
      sub: "Role, alignment & prompt cards",
      action: () => {
        closeCard();
        setShowCardPicker(true);
      },
    },
    {
      icon: "book",
      label: "Script Roles",
      sub: "Read every character's ability",
      action: () => {
        setAlmanacSearch("");
        setShowAlmanac(true);
      },
    },
    {
      icon: "roles",
      label: "Add Token",
      sub: "Create tokens & reminders",
      action: () => setShowAllRoles(true),
    },
    {
      icon: "mask",
      label: "Bluffs",
      sub: "Show the Demon's bluffs",
      action: () => setShowBluffs(true),
    },
    showFsButton && {
      icon: isFs ? "shrink" : "expand",
      label: isFs ? "Exit Fullscreen" : "Fullscreen",
      sub: isFs ? "Show the browser bars again" : "Hide the browser bars",
      action: toggleFullscreen,
    },
  ].filter(Boolean);

  const nightRows = nightTab === "first" ? firstRows : otherRows;
  const nightRoleCount = nightRows.filter((r) => r.role && r.active).length;

  const renderBluffSlot = (index) => {
    const role = bluffs[index];
    return (
      <button
        key={index}
        className="bluff-slot"
        onClick={() => {
          setActiveBluffIndex(index);
          setShowBluffRolePicker(true);
        }}
      >
        <div
          className={`bluff-slot__token${role ? "" : " empty"}`}
          style={{ backgroundImage: `url(${circle})` }}
        >
          {role ? (
            <img src={role.icon} draggable={false} alt="" />
          ) : (
            <span className="bluff-slot__plus">+</span>
          )}
        </div>
        <div className={`bluff-slot__name${role ? " filled" : ""}`}>
          {role ? role.name : "Choose role"}
        </div>
      </button>
    );
  };

  const renderGraveCard = (p) => {
    const ghostUsed = playerStatus[p.key] === "dead_no_vote";
    return (
      <div
        key={p.key}
        className={`grave-card${p.evil ? " evil" : ""}${p.dead ? " dead" : ""}`}
        onClick={() => toggleDeath(p.key)}
      >
        <div
          className="grave-card__token"
          style={{ backgroundImage: `url(${circle})` }}
        >
          {p.role.icon && (
            <img
              className="grave-card__icon"
              src={p.role.icon}
              draggable={false}
              alt=""
              style={{ filter: p.dead ? undefined : recolorFilter(p.role) }}
            />
          )}
          {p.dead && (
            <img className="grave-card__shroud" src={deathMark} draggable={false} alt="" />
          )}
        </div>
        <div className="grave-card__role">{p.role.name}</div>
        <div className="grave-card__player">
          {p.role.playerName || `Seat ${p.index + 1}`}
        </div>
        {p.dead ? (
          <button
            className={`ghost-vote${ghostUsed ? " used" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              toggleGhostVote(p.key);
            }}
            title="Toggle ghost vote"
          >
            {ghostUsed ? "Vote used" : "Ghost vote"}
          </button>
        ) : (
          <div className="grave-card__status">Alive</div>
        )}
      </div>
    );
  };

  return (
    <div
      className="grimoire"
      style={{ backgroundImage: `url(${gameTable})` }}
    >
      <RecolorFilters />
      {/* ================= HUD ================= */}
      <div className="game-hud">
        <button
          className="btn btn--danger btn--sm"
          onClick={() => setConfirmEnd(true)}
        >
          End Game
        </button>

        <div
          className="hud-status"
          onClick={() => setShowDeathScreen(true)}
          title="Open Death Screen"
        >
          <span className="hud-status__main">
            {aliveCount} / {players.length} alive
          </span>
          <span className="hud-status__sub">
            {votesNeeded} votes to execute
            {deadCount > 0 ? ` · ${ghostVotesLeft} ghost` : ""}
          </span>
        </div>

        <div style={{ position: "relative" }}>
          <button
            className="btn btn--sm"
            onClick={() => setMenuOpen((p) => !p)}
          >
            <Icon name="menu" size={15} /> Menu
          </button>

          {menuOpen && (
            <div className="dropdown">
              {menuItems.map((item, i) => (
                <div key={item.label}>
                  {i === 2 && <div className="dropdown__sep" />}
                  <button
                    onClick={() => {
                      item.action();
                      setMenuOpen(false);
                    }}
                  >
                    <span className="dropdown__icon">
                      <Icon name={item.icon} size={18} />
                    </span>
                    <span className="dropdown__label">
                      <b>{item.label}</b>
                      <small>{item.sub}</small>
                    </span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {menuOpen && (
        <div className="menu-scrim" onClick={() => setMenuOpen(false)} />
      )}

      {/* ================= TRAYS ================= */}
      <div
        className="tray tray--death"
        title="Drag onto a token to mark a death"
        onMouseDown={(e) => startDeathDrag(e.clientX, e.clientY)}
        onTouchStart={(e) => {
          const t = e.touches[0];
          startDeathDrag(t.clientX, t.clientY);
        }}
      >
        <img src={deathMark} draggable={false} alt="Death shroud" />
      </div>

      <button
        className="tray tray--show"
        title="Show a card to a player"
        onClick={() => {
          closeCard();
          setShowCardPicker(true);
        }}
      >
        <Icon name="eye" size={22} />
        <span>Show</span>
      </button>

      <div
        className={`tray tray--trash${
          overTrash ? " hot" : dragging.id ? " armed" : ""
        }`}
      >
        <Icon name="trash" size={30} />
      </div>

      {/* linije od tokena do zakačenih remindera */}
      <svg className="attach-lines" width="100%" height="100%">
        {Object.entries(attachedPos).map(([rid, pos]) =>
          pos.from ? (
            <line
              key={rid}
              x1={pos.from.x}
              y1={pos.from.y}
              x2={pos.x}
              y2={pos.y}
            />
          ) : null
        )}
      </svg>

      {/* ================= REMINDERS ================= */}
      {reminderItems.map((reminder) => {
          const key = reminder.reminderId;
          const p = reminderPosFor(key, reminderPositions[key]);
          const isAttached = Boolean(attachedPos[key]);
          const startDrag = () => {
            if (isAttached) {
              setReminderPositions((prev) => ({ ...prev, [key]: p }));
            }
            setDragging({ id: key, type: "reminder" });
          };

          return (
            <div
              key={key}
              className={`reminder${isAttached ? " attached" : ""}${
                isAttached && animateAttached ? " animate" : ""
              }${dragging.id === key ? " lifted" : ""}`}
              onMouseDown={startDrag}
              onTouchStart={startDrag}
              onClick={(e) => {
                e.stopPropagation();

                if (reminder.role.name === "Juggler") {
                  setJugglerMap((prev) => {
                    const current = prev[key] ?? 0;
                    return { ...prev, [key]: current >= 5 ? 0 : current + 1 };
                  });
                }
                if (reminder.role.name === "Oracle") {
                  const oracleKey = reminderKey("Oracle");
                  setOracleMap((prev) => {
                    const current = prev[oracleKey] ?? 0;
                    return { ...prev, [oracleKey]: current >= 5 ? 0 : current + 1 };
                  });
                }
                if (reminder.role.name === "Mathematician") {
                  const mathematicianKey = reminderKey("Mathematician");
                  setMathematicianMap((prev) => {
                    const current = prev[mathematicianKey] ?? 0;
                    return {
                      ...prev,
                      [mathematicianKey]: current >= 5 ? 0 : current + 1,
                    };
                  });
                }
              }}
              style={{
                left: p.x,
                top: p.y,
                backgroundImage: `url(${reminderToken})`,
              }}
            >
              <img
                className="reminder__icon"
                src={reminder.role?.icon}
                draggable={false}
                alt=""
              />

              {reminder.text && (
                <svg viewBox="0 0 100 100">
                  <defs>
                    <path
                      id={`reminderTextPath-${key}`}
                      d="M 15 54 A 36 36 0 0 0 85 54"
                      fill="none"
                    />
                  </defs>
                  <text
                    fill="white"
                    fontSize={isAttached ? 12 : 9}
                    fontWeight="700"
                    textAnchor="middle"
                    stroke="rgba(0,0,0,0.9)"
                    strokeWidth="2.2"
                    paintOrder="stroke"
                    letterSpacing="-0.3"
                    style={{ fontFamily: "var(--font-display)" }}
                  >
                    <textPath href={`#reminderTextPath-${key}`} startOffset="50%">
                      {reminder.role.name === "Juggler"
                        ? jugglerMap[key] ?? 0
                        : reminder.role.name === "Oracle"
                        ? oracleMap[reminderKey("Oracle")] ?? 0
                        : reminder.role.name === "Mathematician"
                        ? mathematicianMap[reminderKey("Mathematician")] ?? 0
                        : reminder.text}
                    </textPath>
                  </text>
                </svg>
              )}
            </div>
          );
        })}

      {/* ================= PLAYER TOKENS ================= */}
      {players.map(({ role, key, index, dead, evil }) => {
        const p = tokenPositions[key] || { x: 100, y: 100 };
        const firstNightNumber = firstNightNumbers[role.name];
        const otherNightNumber = otherNightNumbers[role.name];

        return (
          <div
            key={key}
            className={`token${dead ? " dead" : ""}${
              dragging.id === key ? " dragging" : ""
            }${dropTarget === key ? " drop-target" : ""}`}
            onMouseDown={() => setDragging({ id: key, type: "assignedToken" })}
            onTouchStart={() => setDragging({ id: key, type: "assignedToken" })}
            style={{
              left: p.x,
              top: p.y,
              backgroundImage: `url(${circle})`,
              "--team-rgb": evil ? EVIL_RGB : GOOD_RGB,
            }}
          >
            {role.playerName && (
              <div className="player-label">{role.playerName}</div>
            )}

            {firstNightNumber && (
              <div className="night-badge night-badge--first" title="First night">
                {firstNightNumber}
              </div>
            )}
            {otherNightNumber && (
              <div className="night-badge night-badge--other" title="Other nights">
                {otherNightNumber}
              </div>
            )}

            {role.icon && (
              <img
                className="token__icon"
                src={role.icon}
                draggable={false}
                alt=""
                style={{ filter: recolorFilter(role) }}
              />
            )}
            <div className="token__name">{role.name}</div>

            <div
              className="token__gear"
              title="Role settings"
              onMouseDown={(e) => e.stopPropagation()}
              onTouchStart={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                setRoleChangeIndex(index);
                setRoleChangePick(role);
                setPlayerNameInput(assignedRoles[index]?.playerName || "");
                setAlignmentInput(assignedRoles[index]?.alignment || null);
              }}
            >
              <Icon name="gear" size={14} />
            </div>
          </div>
        );
      })}

      {/* ================= DEATH SHROUDS ================= */}
      {deathMarks.map((mark) => {
        const attachedPosition = mark.attachedTo
          ? tokenPositions[mark.attachedTo]
          : null;
        const isAttached = Boolean(attachedPosition);
        const x = isAttached ? attachedPosition.x : mark.x;
        const y = isAttached ? attachedPosition.y - 37.5 : mark.y;

        return (
          <img
            key={mark.id}
            className="shroud"
            src={deathMark}
            draggable={false}
            alt=""
            onMouseDown={(e) => {
              e.stopPropagation();
              setDragging({ id: mark.id, type: "deathMark" });
              setMoved(false);
            }}
            onTouchStart={(e) => {
              e.stopPropagation();
              setDragging({ id: mark.id, type: "deathMark" });
              setMoved(false);
            }}
            style={{
              left: x,
              top: y - 5.5,
              transform: isAttached ? "translate(-50%, 0)" : "translate(-50%, -50%)",
            }}
          />
        );
      })}

      {/* ================= TEMPORARY TOKENS ================= */}
      {temporaryRoles.map((role) => {
        const isReminder = role.tipTokena === 1;
        const p = {
          ...(tokenPositions[role.id] || {
            x: window.innerWidth / 2,
            y: window.innerHeight / 2,
          }),
        };
        const tempAttached = isReminder && Boolean(attachedPos[role.id]);
        if (isReminder) {
          const rp = reminderPosFor(role.id, tokenPositions[role.id]);
          p.x = rp.x;
          p.y = rp.y;
        }
        const startDrag = () => {
          if (tempAttached) {
            setTokenPositions((prev) => ({ ...prev, [role.id]: { x: p.x, y: p.y } }));
          }
          setDragging({ id: role.id, type: "temporaryToken" });
        };

        if (isReminder) {
          return (
            <div
              key={role.id}
              className={`reminder reminder--temp${tempAttached ? " attached" : ""}${
                tempAttached && animateAttached ? " animate" : ""
              }${dragging.id === role.id ? " lifted" : ""}`}
              onMouseDown={startDrag}
              onTouchStart={startDrag}
              style={{
                left: p.x,
                top: p.y,
                backgroundImage: `url(${reminderToken})`,
              }}
            >
              <img
                className="reminder__icon"
                src={role.baseRole.icon}
                draggable={false}
                alt=""
              />
              <svg viewBox="0 0 100 100">
                <defs>
                  <path
                    id={`tempReminderPath-${role.id}`}
                    d="M 15 54 A 36 36 0 0 0 85 54"
                    fill="none"
                  />
                </defs>
                <text
                  fill="white"
                  fontSize={tempAttached ? 12 : 9}
                  fontWeight="700"
                  textAnchor="middle"
                  stroke="rgba(0,0,0,0.9)"
                  strokeWidth="2.2"
                  paintOrder="stroke"
                  letterSpacing="-0.3"
                  style={{ fontFamily: "var(--font-display)" }}
                >
                  <textPath href={`#tempReminderPath-${role.id}`} startOffset="50%">
                    {role.label}
                  </textPath>
                </text>
              </svg>
            </div>
          );
        }

        return (
          <div
            key={role.id}
            className={`token${dragging.id === role.id ? " dragging" : ""}`}
            onMouseDown={startDrag}
            onTouchStart={startDrag}
            style={{
              left: p.x,
              top: p.y,
              zIndex: 50,
              backgroundImage: `url(${circle})`,
              "--team-rgb": teamRgb(role.baseRole.name),
            }}
          >
            <img
              className="token__icon"
              src={role.baseRole.icon}
              draggable={false}
              alt=""
            />
            <div className="token__name">{role.baseRole.name}</div>
            {role.label && <div className="temp-token-label">{role.label}</div>}
          </div>
        );
      })}

      {/* ================= MODALS ================= */}

      {/* END GAME CONFIRM */}
      {confirmEnd && (
        <Modal
          title="End the game?"
          onClose={() => setConfirmEnd(false)}
          footer={
            <>
              <button className="btn btn--ghost" onClick={() => setConfirmEnd(false)}>
                Keep playing
              </button>
              <button className="btn btn--danger" onClick={endGame}>
                End Game
              </button>
            </>
          }
        >
          <p className="confirm-text">
            The grimoire, all tokens, reminders and deaths will be cleared. This
            cannot be undone.
          </p>
        </Modal>
      )}

      {/* NIGHT ORDER */}
      {showNightOrder && (
        <Modal
          className="modal--tall"
          title="Night Order"
          subtitle={`${nightRoleCount} character${nightRoleCount === 1 ? "" : "s"} wake ${
            nightTab === "first" ? "on the first night" : "on other nights"
          }`}
          onClose={() => setShowNightOrder(false)}
          headerExtra={
            <div className="tabs" style={{ marginTop: 12 }}>
              <button
                className={nightTab === "first" ? "active" : ""}
                onClick={() => setNightTab("first")}
              >
                First Night
              </button>
              <button
                className={nightTab === "other" ? "active" : ""}
                onClick={() => setNightTab("other")}
              >
                Other Nights
              </button>
            </div>
          }
        >
          <div className="night-list" key={nightTab}>
            {nightRows.map((r, i) => {
              if (r.special) {
                const step = NIGHT_STEPS[r.special];
                return (
                  <div
                    key={r.special}
                    className="night-row special"
                    style={{ animationDelay: `${Math.min(i, 24) * 0.02}s` }}
                  >
                    <div className="night-row__num moon">{step.glyph}</div>
                    <div>
                      <div className="night-row__title">{step.title}</div>
                      <div className="night-row__desc">{step.desc}</div>
                    </div>
                  </div>
                );
              }

              const names = r.instances
                .map((inst) => inst.playerName)
                .filter(Boolean)
                .join(", ");

              return (
                <div
                  key={r.role.name}
                  className={`night-row${isEvilRole(r.role.name) ? " evil" : ""}${
                    r.active ? "" : " dead"
                  }`}
                  style={{ animationDelay: `${Math.min(i, 24) * 0.02}s` }}
                >
                  <div className="night-row__num">{r.number ?? "–"}</div>
                  <img src={r.role.icon} alt="" draggable={false} />
                  <div>
                    <div className="night-row__title">
                      {r.role.name}
                      {names && <span className="night-row__who">{names}</span>}
                      {r.dead && (
                        <span className="night-row__tag">
                          {r.active ? "dead · still wakes" : "dead"}
                        </span>
                      )}
                    </div>
                    <div className="night-row__desc">{r.role.description}</div>
                  </div>
                </div>
              );
            })}
            {nightRows.every((r) => r.special) && (
              <div className="empty-state">
                No character in play wakes on {nightTab === "first" ? "the first night" : "other nights"}.
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* DEATH SCREEN */}
      {showDeathScreen && (
        <Modal
          className="modal--tall"
          title="Death Screen"
          subtitle="Who has fallen, and who still walks the town"
          onClose={() => setShowDeathScreen(false)}
        >
          <div className="stats">
            <div className="stat">
              <b>{aliveCount}</b>
              <span>Alive</span>
            </div>
            <div className="stat dead">
              <b>{deadCount}</b>
              <span>Dead</span>
            </div>
            <div className="stat">
              <b>{votesNeeded}</b>
              <span>To execute</span>
            </div>
          </div>
          <p className="grave-hint">
            Tap a player to kill or revive them. Tap “Ghost vote” once it has been spent.
          </p>

          {deadCount > 0 && (
            <>
              <div className="grave-section">The Dead · {deadCount}</div>
              <div className="grave-grid">
                {players.filter((p) => p.dead).map(renderGraveCard)}
              </div>
            </>
          )}

          <div className="grave-section">The Living · {aliveCount}</div>
          {aliveCount > 0 ? (
            <div className="grave-grid">
              {players.filter((p) => !p.dead).map(renderGraveCard)}
            </div>
          ) : (
            <div className="empty-state">Nobody is left alive.</div>
          )}
        </Modal>
      )}

      {/* SCRIPT SHEET */}
      {showSheet && sheetImage && (
        <Modal
          className="modal--wide"
          title="Script Sheet"
          onClose={() => setShowSheet(false)}
        >
          <img className="sheet-img" src={sheetImage} alt="Script sheet" />
        </Modal>
      )}

      {/* BLUFFS */}
      {showBluffs && (
        <Modal
          title="Demon Bluffs"
          subtitle="Tap a token to choose a not-in-play character"
          solid
          onClose={() => setShowBluffs(false)}
        >
          <div className="bluff-row">{[0, 1, 2].map(renderBluffSlot)}</div>
        </Modal>
      )}

      {showBluffRolePicker && (
        <Modal
          className="modal--wide"
          title="Choose Bluff"
          onClose={() => setShowBluffRolePicker(false)}
        >
          {visibleRoles &&
            Object.entries(visibleRoles)
              .filter(([, list]) => list.length > 0)
              .map(([category, list]) => (
                <div key={category}>
                  <div className="section-title" style={{ marginTop: 6 }}>
                    {CATEGORY_LABELS[category] || category}
                  </div>
                  <div className="role-tile-grid">
                    {list.map((role) => {
                      const inPlay = assignedRoles.some(
                        (r) => norm(r.name) === norm(role.name)
                      );
                      return (
                        <div
                          key={role.name}
                          className={`role-tile${isEvilRole(role.name) ? " evil" : ""}`}
                          style={inPlay ? { opacity: 0.35 } : undefined}
                          title={inPlay ? "In play" : role.name}
                          onClick={() => {
                            setBluffs((prev) => {
                              const next = [...prev];
                              next[activeBluffIndex] = role;
                              return next;
                            });
                            setShowBluffRolePicker(false);
                          }}
                        >
                          <img src={role.icon} draggable={false} alt="" />
                          <span>{role.name}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
        </Modal>
      )}

      {/* ALL ROLES */}
      {showAllRoles && (
        <Modal
          className="modal--wide"
          title={`All ${script === "CUSTOM" ? "Custom" : script} Roles`}
          subtitle="Tap a character to create a token or a reminder"
          onClose={() => {
            setShowAllRoles(false);
            setSelectedRole(null);
          }}
        >
          {visibleRoles &&
            Object.entries(visibleRoles)
              .filter(([, list]) => list.length > 0)
              .map(([category, list]) => (
                <div key={category}>
                  <div className="section-title" style={{ marginTop: 6 }}>
                    {CATEGORY_LABELS[category] || category}
                  </div>
                  <div className="role-tile-grid">
                    {list.map((role) => (
                      <div
                        key={role.name}
                        className={`role-tile${isEvilRole(role.name) ? " evil" : ""}`}
                        onClick={() => {
                          setSelectedRole(role);
                          setCustomPrompt("");
                          setShowPromptMenu(true);
                        }}
                      >
                        {role.icon && <img src={role.icon} draggable={false} alt="" />}
                        <span>{role.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
        </Modal>
      )}

      {selectedRole && showPromptMenu && (
        <Modal
          title="Create from character"
          solid
          onClose={() => {
            setShowPromptMenu(false);
            setSelectedRole(null);
          }}
          footer={
            <>
              <button className="btn" onClick={() => createTemporary(1)}>
                Create Reminder
              </button>
              <button className="btn btn--gold" onClick={() => createTemporary(0)}>
                Create Token
              </button>
            </>
          }
        >
          <div className="role-detail">
            <div
              className="big-token"
              style={{
                backgroundImage: `url(${circle})`,
                width: "min(170px, 46vw)",
                "--team-rgb": teamRgb(selectedRole.name),
              }}
            >
              <img src={selectedRole.icon} alt="" draggable={false} />
            </div>
            <div className="role-detail__name">{selectedRole.name}</div>
            {selectedRole.description && (
              <div className="role-detail__desc">{selectedRole.description}</div>
            )}
            <input
              className="text-input"
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="Label (optional)…"
              maxLength={24}
            />
          </div>
        </Modal>
      )}

      {/* ROLE SETTINGS (gear) */}
      {roleChangeIndex !== null && (
        <Modal
          className="modal--wide"
          title="Role Settings"
          subtitle={`Seat ${roleChangeIndex + 1} · currently ${
            assignedRoles[roleChangeIndex]?.name ?? ""
          }`}
          onClose={() => {
            setRoleChangeIndex(null);
            setRoleChangePick(null);
            setPlayerNameInput("");
          }}
          headerExtra={
            <div className="settings-head">
            <div className="field">
              <label htmlFor="player-name">Player name</label>
              <input
                id="player-name"
                className="text-input"
                type="text"
                maxLength={10}
                value={playerNameInput}
                onChange={(e) => setPlayerNameInput(e.target.value)}
                placeholder="Name…"
              />
            </div>
            <div className="field">
              <label>Team colour</label>
              <div className="segmented">
                {[
                  { id: null, label: "Default" },
                  { id: "good", label: "Good" },
                  { id: "evil", label: "Evil" },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    className={`${alignmentInput === opt.id ? "active" : ""}${
                      opt.id ? ` seg-${opt.id}` : ""
                    }`}
                    onClick={() => setAlignmentInput(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {roleChangePick?.icon && (
                <img
                  className="settings-preview"
                  src={roleChangePick.icon}
                  alt=""
                  draggable={false}
                  style={{
                    filter: recolorFilter({ ...roleChangePick, alignment: alignmentInput }),
                  }}
                />
              )}
            </div>
            </div>
          }
          footer={
            <button
              className="btn btn--gold btn--lg"
              disabled={!roleChangePick}
              onClick={() =>
                applyRoleChange(
                  roleChangeIndex,
                  roleChangePick,
                  playerNameInput,
                  alignmentInput
                )
              }
            >
              Save
            </button>
          }
        >
          {visibleRoles &&
            Object.entries(visibleRoles)
              .filter(([, list]) => list.length > 0)
              .map(([category, list]) => (
                <div key={category}>
                  <div className="section-title" style={{ marginTop: 6 }}>
                    {CATEGORY_LABELS[category] || category}
                  </div>
                  <div className="role-tile-grid">
                    {list.map((role) => (
                      <div
                        key={role.name}
                        className={`role-tile${isEvilRole(role.name) ? " evil" : ""}${
                          roleChangePick?.name === role.name ? " selected" : ""
                        }`}
                        onClick={() => setRoleChangePick(role)}
                      >
                        {role.icon && <img src={role.icon} draggable={false} alt="" />}
                        <span>{role.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
        </Modal>
      )}
      {/* SHOW TO PLAYER — izbor kartice */}
      {showCardPicker && (
        <Modal
          className="modal--wide"
          title={
            cardDraft
              ? cardDraft.custom
                ? "Custom message"
                : cardDraft.title
              : "Show to Player"
          }
          subtitle={
            !cardDraft
              ? "Pick a card, then turn the screen towards the player"
              : cardDraft.pick
              ? cardDraft.pick === 1
                ? "Tap a character to show it"
                : `Choose up to ${cardDraft.pick} characters`
              : cardDraft.number
              ? "Tap a number to show it"
              : "Type what the player should see"
          }
          onClose={() => {
            setShowCardPicker(false);
            closeCard();
          }}
          headerExtra={
            cardDraft && (
              <div style={{ padding: "10px 16px 0" }}>
                <button
                  className="btn btn--ghost btn--sm"
                  onClick={() => {
                    setCardDraft(null);
                    setCardRoles([]);
                  }}
                >
                  <Icon name="back" size={14} /> All cards
                </button>
              </div>
            )
          }
          footer={
            cardDraft?.pick > 1 ? (
              <>
                <button
                  className="btn btn--ghost"
                  disabled={!cardRoles.length}
                  onClick={() => setCardRoles([])}
                >
                  Clear
                </button>
                <button
                  className="btn btn--gold"
                  disabled={!cardRoles.length}
                  onClick={() => openCard(cardDraft, { roles: cardRoles })}
                >
                  Show ({cardRoles.length})
                </button>
              </>
            ) : cardDraft?.custom ? (
              <button
                className="btn btn--gold"
                disabled={!cardText.trim()}
                onClick={() => openCard(cardDraft, { title: cardText.trim() })}
              >
                Show
              </button>
            ) : null
          }
        >
          {!cardDraft &&
            SHOW_CARD_GROUPS.map((g) => (
              <div key={g.group}>
                <div className="section-title" style={{ marginTop: 6 }}>
                  {g.group}
                </div>
                <div className="card-preset-grid">
                  {g.items.map((item) => (
                    <button
                      key={item.id}
                      className={`card-preset tone-${item.tone || "gold"}`}
                      onClick={() => pickCardPreset(item)}
                    >
                      <span className="card-preset__icon">
                        <Icon name={item.icon} size={18} />
                      </span>
                      <span className="card-preset__title">
                        {item.custom ? "Custom message" : item.title}
                        {item.pick || item.number || item.custom ? " …" : ""}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}

          {cardDraft?.pick &&
            visibleRoles &&
            Object.entries(visibleRoles)
              .filter(([, list]) => list.length > 0)
              .map(([category, list]) => (
                <div key={category}>
                  <div className="section-title" style={{ marginTop: 6 }}>
                    {CATEGORY_LABELS[category] || category}
                  </div>
                  <div className="role-tile-grid">
                    {list.map((role) => {
                      const order = cardRoles.findIndex((r) => r.name === role.name);
                      return (
                        <div
                          key={role.name}
                          className={`role-tile${isEvilRole(role.name) ? " evil" : ""}${
                            order !== -1 ? " selected" : ""
                          }`}
                          style={{ position: "relative" }}
                          onClick={() => {
                            if (cardDraft.pick === 1) {
                              openCard(cardDraft, { roles: [role] });
                              return;
                            }
                            setCardRoles((prev) =>
                              prev.some((r) => r.name === role.name)
                                ? prev.filter((r) => r.name !== role.name)
                                : prev.length >= cardDraft.pick
                                ? prev
                                : [...prev, role]
                            );
                          }}
                        >
                          {order !== -1 && <div className="role-card__order">{order + 1}</div>}
                          {role.icon && <img src={role.icon} draggable={false} alt="" />}
                          <span>{role.name}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}

          {cardDraft?.number && (
            <div className="number-grid">
              {Array.from({ length: 13 }, (_, n) => (
                <button key={n} onClick={() => openCard(cardDraft, { number: n })}>
                  {n}
                </button>
              ))}
            </div>
          )}

          {cardDraft?.custom && (
            <div className="role-detail">
              <input
                className="text-input"
                autoFocus
                value={cardText}
                onChange={(e) => setCardText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && cardText.trim())
                    openCard(cardDraft, { title: cardText.trim() });
                }}
                placeholder="e.g. You are poisoned"
                maxLength={80}
              />
            </div>
          )}
        </Modal>
      )}

      {/* SHOW TO PLAYER — kartica preko celog ekrana */}
      {cardDisplay && (
        <div
          className={`showcard tone-${cardDisplay.tone || "gold"}`}
          onClick={cardDisplay.script ? undefined : closeCard}
          onTouchStart={(e) => e.stopPropagation()}
        >
          <button
            className="modal-close showcard__close"
            onClick={(e) => {
              e.stopPropagation();
              closeCard();
            }}
            aria-label="Close"
          >
            ✕
          </button>
          <div className="showcard__inner">
            <div className="eyebrow">The Storyteller shows you</div>

            {cardDisplay.title && (
              <h1
                className={`showcard__title${
                  cardDisplay.huge ? " huge" : cardDisplay.big ? " big" : ""
                }`}
              >
                {cardDisplay.title}
              </h1>
            )}

            {cardDisplay.number != null && (
              <div className="showcard__number">{cardDisplay.number}</div>
            )}

            {cardDisplay.roles?.length > 0 && (
              <div className={`showcard__roles n${cardDisplay.roles.length}`}>
                {cardDisplay.roles.map((r) => (
                  <div key={r.name} className="showcard__role">
                    <div
                      className="big-token"
                      style={{
                        backgroundImage: `url(${circle})`,
                        "--team-rgb": teamRgb(r.name),
                      }}
                    >
                      <img src={r.icon} alt="" draggable={false} />
                    </div>
                    <div className="showcard__rolename">{r.name}</div>
                    {cardDisplay.roles.length === 1 && r.description && (
                      <div className="showcard__desc">{r.description}</div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {cardDisplay.script && visibleRoles && (
              <div className="showcard__script">
                {Object.entries(visibleRoles)
                  .filter(([, list]) => list.length > 0)
                  .map(([category, list]) => (
                    <div key={category}>
                      <div className="section-title" style={{ marginTop: 10 }}>
                        {CATEGORY_LABELS[category] || category}
                      </div>
                      <div className="role-tile-grid">
                        {list.map((role) => (
                          <div
                            key={role.name}
                            className={`role-tile${isEvilRole(role.name) ? " evil" : ""}`}
                          >
                            {role.icon && <img src={role.icon} draggable={false} alt="" />}
                            <span>{role.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
              </div>
            )}

            {!cardDisplay.script && (
              <div className="showcard__hint">Tap anywhere to close</div>
            )}
          </div>
        </div>
      )}

      {/* SCRIPT ROLES — čitanje svih uloga iz skripte */}
      {showAlmanac && (() => {
        const q = almanacSearch.trim().toLowerCase();
        const inPlay = new Set(assignedRoles.map((r) => norm(r.name)));
        const total = visibleFlatRoles.length;
        return (
          <Modal
            className="modal--wide"
            title="Script Roles"
            subtitle={`${total} characters on this script`}
            onClose={() => setShowAlmanac(false)}
            headerExtra={
              <div style={{ padding: "12px 16px 0" }}>
                <div className="search" style={{ margin: 0, maxWidth: "none" }}>
                  <input
                    value={almanacSearch}
                    onChange={(e) => setAlmanacSearch(e.target.value)}
                    placeholder="Search characters or abilities…"
                  />
                </div>
              </div>
            }
          >
            {visibleRoles &&
              Object.entries(visibleRoles).map(([category, list]) => {
                const filtered = list.filter(
                  (role) =>
                    !q ||
                    role.name.toLowerCase().includes(q) ||
                    (role.description || "").toLowerCase().includes(q)
                );
                if (!filtered.length) return null;
                return (
                  <div key={category}>
                    <div className="section-title" style={{ marginTop: 6 }}>
                      {CATEGORY_LABELS[category] || category}
                      <small>{filtered.length}</small>
                    </div>
                    <div className="almanac-list">
                      {filtered.map((role) => (
                        <div
                          key={role.name}
                          className={`almanac-row${isEvilRole(role.name) ? " evil" : ""}`}
                        >
                          {role.icon && <img src={role.icon} alt="" draggable={false} />}
                          <div>
                            <div className="almanac-row__head">
                              <b>{role.name}</b>
                              {inPlay.has(norm(role.name)) && (
                                <span className="almanac-tag">In play</span>
                              )}
                            </div>
                            <div className="almanac-row__desc">
                              {role.description || "No description available."}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
          </Modal>
        );
      })()}
    </div>
  );
}

// ---------------- MAIN MENU ----------------
if (screen === "menu") {
  const editions = [
    { id: "TB", logo: tbLogo, label: "Trouble Brewing", rgb: "214, 60, 70" },
    { id: "BMR", logo: bmrLogo, label: "Bad Moon Rising", rgb: "232, 150, 70" },
    { id: "SNV", logo: snvLogo, label: "Sects & Violets", rgb: "165, 115, 235" },
    { id: "CUSTOM", logo: customLogo, label: "Custom Script", rgb: "110, 195, 145" },
  ];

  const pickEdition = (id) => {
    setSelectedRoles([]);
    setTemporaryRoles([]);
    setScript(id);
    setGamePhase("menu");

    if (id === "CUSTOM" && (savedScripts.length > 0 || customScriptRoles.length > 0)) {
      setScreen("customLibrary");
    } else if (id === "CUSTOM") {
      setCustomScriptDraft([]);
      setActiveScriptId(null);
      setScriptNameInput("");
      setRoleSearch("");
      setScreen("customScriptSetup");
    } else {
      setScreen("roles");
    }
  };

  return (
    <div className="screen">
      <div className="screen-bg" style={{ backgroundImage: `url(${menuBackground})` }} />
      <Embers />
      {showFsButton && (
        <button
          className="icon-btn fs-btn"
          onClick={toggleFullscreen}
          aria-label={isFs ? "Exit fullscreen" : "Fullscreen"}
          title={isFs ? "Exit fullscreen" : "Fullscreen"}
        >
          <Icon name={isFs ? "shrink" : "expand"} size={18} />
        </button>
      )}
      <div className="screen-center">
        <img className="menu-logo" src={botcText} alt="Blood on the Clocktower" />
        <div className="eyebrow">Storyteller's Grimoire</div>
        <div className="divider">
          <span className="divider__gem" />
        </div>

        <div className="edition-grid">
          {editions.map((ed) => (
            <button
              key={ed.id}
              className="edition-card"
              style={{ "--ed-rgb": ed.rgb }}
              onClick={() => pickEdition(ed.id)}
            >
              <img src={ed.logo} alt={ed.label} draggable={false} />
              <span className="edition-card__label">{ed.label}</span>
            </button>
          ))}
        </div>

        <div className="menu-footer">
          <img src={ccc} alt="Community Created Content" draggable={false} />
        </div>
      </div>
    </div>
  );
}

// ---------------- SHARED: ROLE CARD ----------------
const renderRoleCard = (role, { selected, onClick, children, badge }) => (
  <div
    key={role.name}
    className={`role-card${isEvilRole(role.name) ? " evil" : ""}${selected ? " selected" : ""}`}
    onClick={onClick}
  >
    {badge}
    {selected && !badge && <div className="role-card__check">✓</div>}
    {role.icon ? (
      <img className="role-card__icon" src={role.icon} draggable={false} alt="" />
    ) : (
      <div className="role-card__icon" />
    )}
    <p className="role-card__name">{role.name}</p>
    <p className="role-card__desc">{role.description || "No description available."}</p>
    {children}
  </div>
);

// ---------------- CUSTOM SCRIPT LIBRARY (sačuvane skripte) ----------------
if (screen === "customLibrary") {
  const activeSaved = savedScripts.find((s) => s.id === activeScriptId);
  const hasUnsaved = customScriptRoles.length > 0 && !activeSaved;

  const openSetup = (roles, id, name) => {
    setImportNotice("");
    setCustomScriptDraft([...roles]);
    setActiveScriptId(id);
    setScriptNameInput(name);
    setRoleSearch("");
    setScreen("customScriptSetup");
  };

  const playScript = (s) => {
    setCustomScriptRoles([...s.roles]);
    setActiveScriptId(s.id);
    setSelectedRoles([]);
    setGamePhase("menu");
    setScreen("roles");
  };

  const formatDate = (ts) => {
    try {
      return new Date(ts).toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return "";
    }
  };

  const scriptToDelete = savedScripts.find((s) => s.id === confirmDeleteScript);

  return (
    <div className="screen">
      <div className="screen-bg screen-bg--deep" style={{ backgroundImage: `url(${b_custom})` }} />
      <Embers />

      <div className="topbar">
        <button
          className="btn btn--ghost btn--sm"
          onClick={() => {
            setScreen("menu");
            setScript(null);
          }}
        >
          <Icon name="back" size={14} /> Back
        </button>
      </div>

      <div className="page" style={{ paddingBottom: 60 }}>
        <div className="page-hero">
          <img className="page-hero__logo" src={customLogo} alt="Custom Script" />
          <div className="eyebrow">Your scripts</div>
          <p className="lede">
            {savedScripts.length}/{MAX_SAVED_SCRIPTS} saved — pick one to play, or build a new one.
          </p>
        </div>

        <div className="choice-list" style={{ margin: "18px auto 0", maxWidth: 560 }}>
          <button
            className="choice-card"
            onClick={() => openSetup([], null, "")}
          >
            <span className="choice-card__icon">
              <Icon name="plus" size={26} />
            </span>
            <span>
              <div className="choice-card__title">New Script</div>
              <div className="choice-card__text">
                Choose characters from every edition and save the script for later.
              </div>
            </span>
          </button>

          <button
            className="choice-card"
            onClick={() => {
              openSetup([], null, "");
              setImportError("");
              setImportOpen(true);
            }}
          >
            <span className="choice-card__icon">
              <Icon name="upload" size={24} />
            </span>
            <span>
              <div className="choice-card__title">Import Script</div>
              <div className="choice-card__text">
                From a Script Tool screenshot, PDF or JSON — characters and name are filled in for you.
              </div>
            </span>
          </button>

          {hasUnsaved && (
            <button
              className="choice-card"
              onClick={() => {
                setSelectedRoles([]);
                setGamePhase("menu");
                setScreen("roles");
              }}
            >
              <span className="choice-card__icon">
                <Icon name="play" size={24} />
              </span>
              <span>
                <div className="choice-card__title">Continue Last Script</div>
                <div className="choice-card__text">
                  {customScriptRoles.length} characters · not saved yet
                </div>
              </span>
            </button>
          )}
        </div>

        <div className="section-title">
          Saved Scripts
          <small>
            {savedScripts.length}/{MAX_SAVED_SCRIPTS}
          </small>
        </div>

        {savedScripts.length === 0 ? (
          <div className="empty-state">
            No saved scripts yet. Build one and press “Save” — it will appear here.
          </div>
        ) : (
          <div className="script-list">
            {savedScripts.map((s, i) => {
              const roles = s.roles.map((n) => CUSTOM_ROLE_BY_NAME[n]).filter(Boolean);
              const evilCount = roles.filter((r) => isEvilRole(r.name)).length;
              return (
                <div
                  key={s.id}
                  className={`script-card${s.id === activeScriptId ? " active" : ""}`}
                  style={{ animationDelay: `${i * 0.04}s` }}
                >
                  <div className="script-card__head" onClick={() => playScript(s)}>
                    <div>
                      <div className="script-card__name">{s.name}</div>
                      <div className="script-card__meta">
                        {roles.length} characters · {roles.length - evilCount} good ·{" "}
                        {evilCount} evil
                        {s.savedAt ? ` · ${formatDate(s.savedAt)}` : ""}
                      </div>
                    </div>
                    {s.id === activeScriptId && <span className="almanac-tag">Last used</span>}
                  </div>

                  <div className="script-card__icons" onClick={() => playScript(s)}>
                    {roles.slice(0, 12).map((r) => (
                      <img key={r.name} src={r.icon} alt={r.name} title={r.name} draggable={false} />
                    ))}
                    {roles.length > 12 && (
                      <span className="script-card__more">+{roles.length - 12}</span>
                    )}
                  </div>

                  <div className="script-card__actions">
                    <button className="btn btn--gold btn--sm" onClick={() => playScript(s)}>
                      <Icon name="play" size={13} /> Play
                    </button>
                    <button
                      className="btn btn--ghost btn--sm"
                      onClick={() => openSetup(s.roles, s.id, s.name)}
                    >
                      <Icon name="edit" size={13} /> Edit
                    </button>
                    <button
                      className="btn btn--ghost btn--sm"
                      style={{ marginLeft: "auto" }}
                      onClick={() => setConfirmDeleteScript(s.id)}
                      aria-label="Delete script"
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {scriptToDelete && (
        <Modal
          title="Delete script?"
          onClose={() => setConfirmDeleteScript(null)}
          footer={
            <>
              <button className="btn btn--ghost" onClick={() => setConfirmDeleteScript(null)}>
                Cancel
              </button>
              <button
                className="btn btn--danger"
                onClick={() => {
                  setSavedScripts((prev) => prev.filter((s) => s.id !== scriptToDelete.id));
                  if (activeScriptId === scriptToDelete.id) setActiveScriptId(null);
                  setConfirmDeleteScript(null);
                }}
              >
                Delete
              </button>
            </>
          }
        >
          <p className="confirm-text">
            “{scriptToDelete.name}” will be removed from your saved scripts.
          </p>
        </Modal>
      )}
    </div>
  );
}

// ---------------- CUSTOM SCRIPT SETUP ----------------
if (screen === "customScriptSetup") {
  const isDraftSelected = (roleName) => customScriptDraft.includes(roleName);

  const toggleDraftRole = (roleName) => {
    setCustomScriptDraft((prev) =>
      prev.includes(roleName)
        ? prev.filter((r) => r !== roleName)
        : [...prev, roleName]
    );
  };

  const editingSaved = savedScripts.some((s) => s.id === activeScriptId);
  const libraryFull = !editingSaved && savedScripts.length >= MAX_SAVED_SCRIPTS;

  const useDraft = () => {
    setCustomScriptRoles([...customScriptDraft]);
    setSelectedRoles([]);
    setRoleSearch("");
    setGamePhase("menu");
    setScreen("roles");
  };

  const saveDraft = () => {
    const name = scriptNameInput.trim() || `Custom Script ${savedScripts.length + 1}`;
    const id = editingSaved ? activeScriptId : makeId();
    const entry = { id, name, roles: [...customScriptDraft], savedAt: Date.now() };
    setSavedScripts((prev) =>
      editingSaved ? prev.map((x) => (x.id === id ? entry : x)) : [entry, ...prev]
    );
    setActiveScriptId(id);
    useDraft();
  };

  const q = roleSearch.trim().toLowerCase();
  const matches = (role) =>
    !q ||
    role.name.toLowerCase().includes(q) ||
    (role.description || "").toLowerCase().includes(q);

  return (
    <div className="screen">
      <div className="screen-bg screen-bg--deep" style={{ backgroundImage: `url(${b_custom})` }} />

      <div className="topbar">
        <button
          className="btn btn--ghost btn--sm"
          onClick={() => {
            setCustomScriptDraft([]);
            if (savedScripts.length > 0 || customScriptRoles.length > 0) {
              setScreen("customLibrary");
            } else {
              setScreen("menu");
              setScript(null);
            }
          }}
        >
          <Icon name="back" size={14} /> Back
        </button>
        <div style={{ display: "flex", gap: 8 }}>
          {customScriptDraft.length > 0 && (
            <button
              className="btn btn--ghost btn--sm"
              onClick={() => {
                setCustomScriptDraft([]);
                setImportNotice("");
              }}
            >
              Clear
            </button>
          )}
          <button
            className="btn btn--sm"
            onClick={() => {
              setImportError("");
              setImportOpen(true);
            }}
          >
            <Icon name="upload" size={14} /> Import
          </button>
        </div>
      </div>

      <div className="page" style={{ paddingBottom: 210 }}>
        <div className="page-hero">
          <img className="page-hero__logo" src={customLogo} alt="Custom Script" />
          <div className="eyebrow">
            {editingSaved ? "Edit your script" : "Build your script"}
          </div>
          <p className="lede">Pick every character that can appear in your custom script.</p>
          <div className="search">
            <input
              value={roleSearch}
              onChange={(e) => setRoleSearch(e.target.value)}
              placeholder="Search characters or abilities…"
            />
          </div>
          {importNotice && (
            <div className="import-notice">
              <span>{importNotice}</span>
              <button onClick={() => setImportNotice("")} aria-label="Dismiss">
                ✕
              </button>
            </div>
          )}
        </div>

        {Object.entries(customScript).map(([category, list]) => {
          const filtered = list.filter(matches);
          if (filtered.length === 0) return null;
          const picked = list.filter((r) => isDraftSelected(r.name)).length;
          return (
            <div key={category}>
              <div className="section-title">
                {CATEGORY_LABELS[category] || category}
                <small>{picked}/{list.length}</small>
              </div>
              <div className="role-grid">
                {filtered.map((role) =>
                  renderRoleCard(role, {
                    selected: isDraftSelected(role.name),
                    onClick: () => toggleDraftRole(role.name),
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="bottom-bar">
        <div className="bottom-bar__inner">
          <input
            className="text-input script-name-input"
            value={scriptNameInput}
            onChange={(e) => setScriptNameInput(e.target.value)}
            maxLength={32}
            placeholder="Script name…"
          />
          <div className="bottom-bar__row">
            <div className="hint">
              <b>{customScriptDraft.length}</b> characters
              {editingSaved && " · editing saved script"}
              {libraryFull && ` · library full (${MAX_SAVED_SCRIPTS}/${MAX_SAVED_SCRIPTS})`}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                className="btn btn--ghost"
                disabled={customScriptDraft.length === 0}
                onClick={() => {
                  if (!editingSaved) setActiveScriptId(null);
                  useDraft();
                }}
                title="Play without saving"
              >
                Use
              </button>
              <button
                className="btn btn--gold"
                disabled={customScriptDraft.length === 0 || libraryFull}
                onClick={saveDraft}
              >
                {editingSaved ? "Update" : "Save"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {importOpen && (
        <Modal
          title="Import Script"
          subtitle="From script.bloodontheclocktower.com"
          onClose={() => {
            if (!importBusy) setImportOpen(false);
          }}
        >
          <label
            className={`import-drop${importBusy ? " busy" : ""}${importDragOver ? " over" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setImportDragOver(true);
            }}
            onDragLeave={() => setImportDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setImportDragOver(false);
              const f = e.dataTransfer.files?.[0];
              if (f && !importBusy) runImport(f);
            }}
          >
            <input
              type="file"
              accept="image/*,application/pdf,.pdf,application/json,.json"
              hidden
              disabled={importBusy}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) runImport(f);
              }}
            />
            <span className="import-drop__icon">
              <Icon name="upload" size={28} />
            </span>
            <b>{importBusy ? importProgress.msg : "Choose a screenshot, PDF or JSON"}</b>
            {importBusy ? (
              <div className="import-progress">
                <div style={{ width: `${Math.round(importProgress.pct * 100)}%` }} />
              </div>
            ) : (
              <span>
                A clear, uncropped screenshot works best. The PDF and JSON downloads from the
                Script Tool are read exactly.
              </span>
            )}
          </label>

          {importError && <div className="import-error">{importError}</div>}

          <div className="grave-section">or paste JSON</div>
          <textarea
            className="import-json"
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
            placeholder='[{"id":"_meta","name":"My Script"},"washerwoman","imp", …]'
            rows={4}
            disabled={importBusy}
          />
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 10 }}>
            <button
              className="btn btn--gold"
              disabled={!importJson.trim() || importBusy}
              onClick={importFromJsonText}
            >
              Import JSON
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ---------------- DISTRIBUTION CHOICE ----------------
if (gamePhase === "distributionChoice") {
  return (
    <div className="screen">
      <div className="screen-bg screen-bg--deep" style={{ backgroundImage: `url(${gameBackground})` }} />
      <Embers />
      <div className="topbar" style={{ position: "absolute", left: 0, right: 0, background: "none" }}>
        <button className="btn btn--ghost btn--sm" onClick={() => setGamePhase("menu")}>
          <Icon name="back" size={14} /> Back
        </button>
      </div>
      <div className="screen-center">
        <div className="eyebrow">
          {pendingRoles.length} {pendingRoles.length === 1 ? "player" : "players"}
        </div>
        <h1 className="title-xl">Role Distribution</h1>
        <p className="lede">How should the characters be handed out?</p>
        <div className="divider">
          <span className="divider__gem" />
        </div>

        <div className="choice-list">
          <button
            className="choice-card"
            onClick={() => {
              const shuffledRoles = shuffle(pendingRoles);
              setAssignedRoles(shuffledRoles);
              setReminderRoles(shuffledRoles);
              setCurrentPlayer(0);
              setRevealed(false);
              setGamePhase("assign");
            }}
          >
            <span className="choice-card__icon">
              <Icon name="shuffle" size={26} />
            </span>
            <span>
              <div className="choice-card__title">Random</div>
              <div className="choice-card__text">
                Shuffle the characters and pass the device around the circle.
              </div>
            </span>
          </button>

          <button
            className="choice-card"
            onClick={() => {
              setCustomOrderPicks([]);
              setGamePhase("customOrder");
            }}
          >
            <span className="choice-card__icon">
              <Icon name="list" size={26} />
            </span>
            <span>
              <div className="choice-card__title">Custom Order</div>
              <div className="choice-card__text">
                Choose exactly which seat receives which character.
              </div>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------- CUSTOM ORDER ----------------
if (gamePhase === "customOrder") {
  const toggleOrderPick = (role) => {
    setCustomOrderPicks((prev) => {
      const already = prev.some((r) => r.id === role.id);
      if (already) return prev.filter((r) => r.id !== role.id);
      return [...prev, role];
    });
  };

  const complete = customOrderPicks.length === pendingRoles.length;

  return (
    <div className="screen">
      <div className="screen-bg screen-bg--deep" style={{ backgroundImage: `url(${gameBackground})` }} />

      <div className="topbar">
        <button className="btn btn--ghost btn--sm" onClick={() => setGamePhase("distributionChoice")}>
          <Icon name="back" size={14} /> Back
        </button>
        {customOrderPicks.length > 0 && (
          <button className="btn btn--ghost btn--sm" onClick={() => setCustomOrderPicks([])}>
            Reset
          </button>
        )}
      </div>

      <div className="page">
        <div className="page-hero">
          <div className="eyebrow">Seat by seat</div>
          <h1 className="title-lg">Custom Distribution</h1>
          <p className="lede">
            Tap characters in seating order — the first tap goes to Player 1, the second to Player 2, and so on.
          </p>
        </div>

        <div className="role-grid" style={{ marginTop: 18 }}>
          {pendingRoles.map((role) => {
            const orderIndex = customOrderPicks.findIndex((r) => r.id === role.id);
            const isPicked = orderIndex !== -1;
            return (
              <div key={role.id} style={{ display: "contents" }}>
                {renderRoleCard(role, {
                  selected: isPicked,
                  onClick: () => toggleOrderPick(role),
                  badge: isPicked ? (
                    <div className="role-card__order">{orderIndex + 1}</div>
                  ) : null,
                })}
              </div>
            );
          })}
        </div>
      </div>

      <div className="bottom-bar">
        <div className="bottom-bar__inner">
          <div className="bottom-bar__row">
            <div className="hint">
              <b>
                {customOrderPicks.length}/{pendingRoles.length}
              </b>{" "}
              seats assigned
            </div>
            <button
              className="btn btn--gold"
              disabled={!complete}
              onClick={() => {
                setAssignedRoles(customOrderPicks);
                setReminderRoles(customOrderPicks);
                setCurrentPlayer(0);
                setRevealed(false);
                setGamePhase("assign");
              }}
            >
              Confirm
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------- ASSIGN (pass the device) ----------------
if (gamePhase === "assign") {
  const role = assignedRoles[currentPlayer];
  if (!role) {
    return (
      <div className="screen">
        <div className="screen-center">
          <button className="btn btn--gold" onClick={() => setGamePhase("finished")}>
            Continue
          </button>
        </div>
      </div>
    );
  }
  const roleType = getRoleType(role.name);
  const rgb = teamRgb(role.name);
  const isLast = currentPlayer + 1 >= assignedRoles.length;

  return (
    <div className="screen">
      <div className="screen-bg screen-bg--deep" style={{ backgroundImage: `url(${gameBackground})` }} />
      <Embers />
      <div className="screen-center">
        <div className="eyebrow">
          Player {currentPlayer + 1} of {assignedRoles.length}
        </div>
        <div className="progress">
          {assignedRoles.map((_, i) => (
            <span
              key={i}
              className={i < currentPlayer ? "done" : i === currentPlayer ? "current" : ""}
            />
          ))}
        </div>

        {!revealed ? (
          <>
            <button
              className="reveal-back"
              style={{ backgroundImage: `url(${circle})`, marginTop: 18 }}
              onClick={() => setRevealed(true)}
            >
              <span className="reveal-back__q">?</span>
              <span className="reveal-back__label">Tap to reveal</span>
            </button>
            <p className="lede" style={{ marginTop: 14 }}>
              Make sure only this player can see the screen.
            </p>
          </>
        ) : (
          <div className="reveal" key={currentPlayer}>
            <div
              className="big-token"
              style={{ backgroundImage: `url(${circle})`, "--team-rgb": rgb }}
            >
              {role.icon && <img src={role.icon} draggable={false} alt="" />}
            </div>
            <h1 className="title-lg" style={{ marginTop: 6 }}>{role.name}</h1>
            {roleType && (
              <span className="team-badge" style={{ "--team-rgb": rgb }}>
                {roleType}
              </span>
            )}
            <div className="parchment">
              {role.description || "No description available."}
            </div>
            <button
              className="btn btn--danger btn--lg"
              style={{ marginTop: 6 }}
              onClick={() => {
                setRevealed(false);
                if (!isLast) setCurrentPlayer((p) => p + 1);
                else setGamePhase("finished");
              }}
            >
              {isLast ? "Hide & Finish" : "Hide & Pass On"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------- FINISHED ----------------
if (gamePhase === "finished") {
  return (
    <div className="screen">
      <div className="screen-bg screen-bg--deep" style={{ backgroundImage: `url(${gameBackground})` }} />
      <Embers />
      <div className="screen-center">
        <div className="eyebrow">All roles distributed</div>
        <h1 className="title-xl">Night falls on the town</h1>
        <p className="lede">
          {assignedRoles.length} players know who they are. Open the grimoire to begin the first night.
        </p>
        <div className="divider">
          <span className="divider__gem" />
        </div>
        <button className="btn btn--gold btn--lg" onClick={() => setGamePhase("game")}>
          Open the Grimoire
        </button>
      </div>
    </div>
  );
}

// ---------------- ROLES (choose characters in play) ----------------
const editionLogo =
  script === "TB"
    ? tbLogo
    : script === "BMR"
    ? bmrLogo
    : script === "SNV"
    ? snvLogo
    : customLogo;

const countIn = (list) =>
  (list || []).reduce((sum, role) => sum + getSelectedRoleCount(role.name), 0);

const typeCounts = [
  countIn(visibleRoles?.townsfolk),
  countIn(visibleRoles?.outsiders),
  countIn(visibleRoles?.minions),
  countIn(visibleRoles?.demon),
];
const fakeTownsfolk =
  getSelectedRoleCount("Drunk") + getSelectedRoleCount("Marionette");
const playersN = selectedRoles.length - fakeTownsfolk;
const selectedNorms = selectedRoles.map((id) => norm(baseRoleName(id)));
const setup = computeSetup(playersN, selectedNorms, fakeTownsfolk);
const setupMatches =
  setup &&
  !setup.free &&
  setup.combos.some((c) => c.every((v, i) => v === typeCounts[i]));
const chipLabels = ["Town", "Out", "Min", "Dem"];
const roleNameByNorm = (k) =>
  visibleFlatRoles.find((r) => norm(r.name) === k)?.name || k;

return (
  <div className="screen">
    <div className="screen-bg screen-bg--deep" style={{ backgroundImage: `url(${gameBackground})` }} />

    <div className="topbar">
      <button
        className="btn btn--ghost btn--sm"
        onClick={() => {
          setSelectedRoles([]);
          setGamePhase("menu");
          if (script === "CUSTOM") {
            setScreen("customLibrary");
          } else {
            setScreen("menu");
            setScript(null);
          }
        }}
      >
        <Icon name="back" size={14} /> Back
      </button>
      <div style={{ display: "flex", gap: 8 }}>
        <button className="btn btn--ghost btn--sm" onClick={() => setShowCountChart(true)}>
          <Icon name="chart" size={14} /> Chart
        </button>
        {script === "CUSTOM" && (
          <button
            className="btn btn--danger btn--sm"
            onClick={() => {
              const saved = savedScripts.find((x) => x.id === activeScriptId);
              setCustomScriptDraft([...customScriptRoles]);
              setScriptNameInput(saved ? saved.name : "");
              setSelectedRoles([]);
              setRoleSearch("");
              setScreen("customScriptSetup");
            }}
          >
            Edit Script
          </button>
        )}
      </div>
    </div>

    <div className="page">
      <div className="page-hero">
        <img className="page-hero__logo" src={editionLogo} alt="" />
        {script === "CUSTOM" && savedScripts.find((x) => x.id === activeScriptId) && (
          <h1 className="title-lg">
            {savedScripts.find((x) => x.id === activeScriptId).name}
          </h1>
        )}
        <div className="eyebrow">Choose the characters in play</div>
        {script === "CUSTOM" && (
          <p className="lede" style={{ fontSize: 15 }}>
            Use + and − to add a character more than once.
          </p>
        )}
      </div>

      {visibleRoles &&
        Object.entries(visibleRoles).map(([category, list]) => {
          if (!list.length) return null;
          const picked = countIn(list);
          return (
            <div key={category}>
              <div className="section-title">
                {CATEGORY_LABELS[category] || category}
                {picked > 0 && <small>{picked} chosen</small>}
              </div>
              <div className="role-grid">
                {list.map((role) => {
                  const isCustom = script === "CUSTOM";
                  const selectedCount = getSelectedRoleCount(role.name);
                  const isSelected = selectedCount > 0;

                  return renderRoleCard(role, {
                    selected: isSelected,
                    onClick: isCustom ? undefined : () => toggleRole(role.name),
                    badge:
                      isCustom && selectedCount > 1 ? (
                        <div className="role-card__check" style={{ width: "auto", padding: "0 6px", borderRadius: 10 }}>
                          ×{selectedCount}
                        </div>
                      ) : null,
                    children: isCustom ? (
                      <div className="stepper">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            removeRoleSelection(role.name);
                          }}
                          disabled={selectedCount === 0}
                          aria-label="Remove"
                        >
                          −
                        </button>
                        <span>{selectedCount}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            addRoleSelection(role.name);
                          }}
                          aria-label="Add"
                        >
                          +
                        </button>
                      </div>
                    ) : null,
                  });
                })}
              </div>
            </div>
          );
        })}
    </div>

    {/* BOTTOM BAR */}
    <div className="bottom-bar">
      <div className="bottom-bar__inner">
        <div className="counts">
          {typeCounts.map((n, i) => {
            const set = setup ? setup.sets[i] : null;
            const any = setup && (setup.free || (setup.anyOut && i < 2));
            const state =
              !set || setup.free
                ? ""
                : setupMatches
                ? " ok"
                : i < 2
                ? setup.combos.some(
                    (c) => c[0] === typeCounts[0] && c[1] === typeCounts[1]
                  )
                  ? " ok"
                  : " off"
                : set.includes(n)
                ? " ok"
                : " off";
            return (
              <span key={i} className={`chip ${i < 2 ? "good" : "evil"}${state}`}>
                {chipLabels[i]} <b>{n}</b>
                {set && <i>/{formatTarget(set, any)}</i>}
              </span>
            );
          })}
        </div>
        {setup && (setup.mods.length > 0 || setup.needs.length > 0 || setup.notes.length > 0) && (
          <div className="setup-mods">
            {setup.mods.map((m) => (
              <span key={m.key} className="setup-mod">
                <b>{roleNameByNorm(m.key)}</b> {m.text}
              </span>
            ))}
            {setup.needs.map((n) => (
              <span key={n.key} className="setup-mod warn">
                <b>{roleNameByNorm(n.key)}</b> needs the {n.need} in play
              </span>
            ))}
            {setup.notes.map((n) => (
              <span key={n.key} className="setup-mod note">
                <b>{roleNameByNorm(n.key)}</b> {n.text}
              </span>
            ))}
          </div>
        )}
        <div className="bottom-bar__row">
          <div className="hint">
            <b>{Math.max(playersN, 0)}</b> {playersN === 1 ? "player" : "players"}
            {playersN > 0 && playersN < 5 && " · min. 5 recommended"}
            {fakeTownsfolk > 0 && " · Drunk/Marionette need a Townsfolk token"}
          </div>
          <button
            className="btn btn--gold"
            disabled={selectedRoles.length === 0}
            onClick={() => {
              const picked = selectedRoles
                .filter((id) => baseRoleName(id) !== "Drunk")
                .filter((id) => baseRoleName(id) !== "Marionette")
                .map((id) =>
                  visibleFlatRoles.find((r) => r.name === baseRoleName(id))
                )
                .filter(Boolean)
                .map((r, i) => ({ ...r, id: `${r.name}__inst${i}` }));

              setPendingRoles(picked);
              setCustomOrderPicks([]);
              setCurrentPlayer(0);
              setRevealed(false);
              setGamePhase("distributionChoice");

              setDrunkEnabled(
                selectedRoles.some((id) => baseRoleName(id) === "Drunk") ? 1 : 0
              );
              setMarionetteEnabled(
                selectedRoles.some((id) => baseRoleName(id) === "Marionette") ? 1 : 0
              );
            }}
          >
            Accept
          </button>
        </div>
      </div>
    </div>

    {showCountChart && (
      <Modal title="Player Count" subtitle="Recommended characters per number of players" onClose={() => setShowCountChart(false)}>
        <img className="sheet-img" src={playerCountImage} alt="Player count chart" />
      </Modal>
    )}
  </div>
);
}
