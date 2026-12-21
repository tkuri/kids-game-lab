// Race HUD: rank, course progress strip, timer, ability/item buttons, banners and hints.
import { animalOf } from "../sim/animals.js";
import { ITEMS } from "../sim/items.js";
import { actionOf, SWORD_WAIT } from "../sim/challenges.js";
import { TURBO_COOLDOWN } from "../sim/vehicles.js";

const $ = (id) => document.getElementById(id);

// While driving or dueling the ability button does something else, and says so.
const EVENT_ACTIONS = {
  turbo: { icon: "💨", name: "ターボ", accent: "#ff7a2f", wait: (p) => p.turboWait / TURBO_COOLDOWN },
  pedal: { icon: "🚲", name: "こぐ", accent: "#2fb36a", wait: () => 0 },
  sword: { icon: "🗡️", name: "けん", accent: "#2f8cff", wait: (p) => p.swordWait / SWORD_WAIT },
};
// The jump button also changes its job while flying and cycling.
const JUMP_ACTIONS = {
  jump: ["⬆", "ジャンプ"],
  fly: ["🕊️", "パタパタ"],
  bike: ["🚲", "こぐ"],
};
const STAGE_HINT_SECONDS = 4.5;

export function formatTime(t) {
  const s = Math.max(0, t);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return `${m}:${rest.toFixed(1).padStart(4, "0")}`;
}

export function createHud(audio) {
  const hud = $("hud");
  const track = $("progress-track");
  const speedLines = $("speed-lines");
  const markers = [];
  let race = null;
  let bannerTimer = 0;
  let lastCount = null;
  let lastAbilityReady = false;
  let hintStage = 0;
  let hintTimer = 0;

  function setRace(r) {
    race = r;
    for (const m of markers) m.remove();
    markers.length = 0;
    const racing = r.mode !== "plaza" && r.mode !== "survival";
    $("progress-wrap").hidden = !racing;
    $("rank-box").hidden = r.mode === "time" || r.mode === "free" || r.mode === "plaza";
    $("rank-of").textContent = r.mode === "survival" ? "のこり" : `/ ${r.racers.length}`;
    $("rank-suffix").textContent = r.mode === "survival" ? "ひき" : "い";
    $("retry-button").hidden = r.mode === "survival";
    if (racing) {
      // Checkpoint ticks along the strip.
      const span = r.course.finishZ - r.course.startZ;
      // Event courses show a little picture for each event instead of plain ticks.
      for (const stage of r.course.stages.slice(1)) {
        const icon = document.createElement("i");
        icon.className = "stage-icon";
        icon.textContent = stage.icon;
        icon.style.left = `${((stage.z - r.course.startZ) / span) * 100}%`;
        track.append(icon);
        markers.push(icon);
      }
      for (const cp of r.course.stages.length ? [] : r.course.checkpoints.slice(1)) {
        const tick = document.createElement("i");
        tick.className = "cp-tick";
        tick.style.left = `${Math.min(100, ((cp.z - r.course.startZ) / span) * 100)}%`;
        track.append(tick);
        markers.push(tick);
      }
      for (const racer of [...r.racers].reverse()) {
        const m = document.createElement("span");
        m.className = racer.isPlayer ? "marker me" : "marker";
        m.style.setProperty("--c", racer.color);
        m.textContent = animalOf(racer.animal).icon;
        m.dataset.index = racer.index;
        track.append(m);
        markers.push(m);
      }
    }
    $("progress-wrap").classList.toggle("has-stages", r.course.stages.length > 0);
    lastCount = null;
    bannerTimer = 0;
    hintStage = 0;
    hintTimer = 0;
    $("banner").className = "";
    $("banner").textContent = "";
    updateAbility(r.racers[0], true);
  }

  function show(visible) {
    hud.hidden = !visible;
  }

  function banner(text, kind = "", seconds = 1.6) {
    const b = $("banner");
    b.textContent = text;
    b.className = `show ${kind}`;
    bannerTimer = seconds;
  }

  function updateAbility(p, force = false) {
    const animal = animalOf(p.animal);
    const button = $("ability-button");
    const event = EVENT_ACTIONS[actionOf(p)];
    const key = event ? event.name : p.animal;
    if (force || button.dataset.action !== key) {
      button.dataset.action = key;
      $("ability-icon").textContent = event ? event.icon : animal.abilityIcon;
      $("ability-name").textContent = event ? event.name : animal.abilityShort;
      button.style.setProperty("--accent", event ? event.accent : animal.accent);
    }
    if (event) {
      const wait = Math.max(0, event.wait(p));
      button.style.setProperty("--progress", (1 - Math.min(1, wait)).toFixed(3));
      // The sword is always at hand; only the turbo visibly recharges.
      button.classList.toggle("ready", wait <= 0 || event === EVENT_ACTIONS.sword);
      button.classList.remove("max", "pop");
      return;
    }
    const ready = p.cooldown <= 0;
    const frac = ready ? 1 : 1 - p.cooldown / Math.max(animal.cooldown, p.cooldown);
    button.style.setProperty("--progress", frac.toFixed(3));
    button.classList.toggle("ready", ready);
    const max = p.animal === "dog" && p.charge >= 1;
    button.classList.toggle("max", max);
    if (max) $("ability-name").textContent = "MAX!";
    else if ($("ability-name").textContent === "MAX!") $("ability-name").textContent = animal.abilityShort;
    if (ready && !lastAbilityReady && race?.phase === "go") button.classList.add("pop");
    if (!ready) button.classList.remove("pop");
    lastAbilityReady = ready;
  }

  function updateJump(p) {
    const button = $("jump-button");
    const action = p.vehicle === "bike" ? "bike" : p.move === "fly" && !p.vehicle ? "fly" : "jump";
    if (button.dataset.action === action) return;
    button.dataset.action = action;
    const [icon, name] = JUMP_ACTIONS[action];
    $("jump-icon").textContent = icon;
    $("jump-name").textContent = name;
    button.setAttribute("aria-label", name);
  }

  // A small meter for the current event: bites left, snowball size, hearts, balance or pedal speed.
  function updateMeter(p) {
    const meter = $("event-meter");
    const info = meterInfo(p);
    meter.hidden = !info;
    if (!info) return;
    meter.className = info.kind || "";
    $("event-meter-label").textContent = info.label;
    $("event-meter-fill").style.setProperty("--fill", `${Math.round(info.fill * 100)}%`);
  }

  function meterInfo(p) {
    if (p.onRope) {
      const side = p.balance > 0.25 ? "← ひだりへ！" : p.balance < -0.25 ? "みぎへ！ →" : "いいバランス！";
      return { kind: Math.abs(p.balance) > 0.6 ? "balance danger" : "balance", label: side, fill: 0.5 + p.balance * 0.45 };
    }
    if (p.vehicle === "bike") return { kind: p.pedal > 0.8 ? "fast" : "", label: p.pedal > 0.8 ? "🚲 さいこうそく！" : "🚲 れんだで こごう！", fill: p.pedal };
    if (p.move === "handstand" && !p.steady) return { kind: "label-only", label: "🙃 ← と → が はんたい！", fill: 0 };
    if (p.state === "eating") return { label: "🍩 もぐもぐ！", fill: p.tasks[p.taskId]?.amount ?? 0 };
    const snow = race.course.tasks.find((t) => t.type === "snow");
    const ball = snow && p.tasks[snow.id];
    if (ball && !ball.done && p.z < snow.gateZ + 1) {
      const head = ball.amount >= 1;
      return { kind: ball.fluffy ? "fast" : "", label: head ? "⛄ あたまを つくろう" : "⛄ からだを つくろう", fill: ball.amount % 1 };
    }
    if (p.duel >= 0 && race.interference && race.racers.length > 1 && !p.vehicle) return { kind: "hearts", label: "❤️".repeat(Math.max(0, p.hearts)), fill: 0 };
    return null;
  }

  // Explains each event for a few seconds after arriving.
  function stageHint(p, dt) {
    if (p.stage !== hintStage) {
      hintStage = p.stage;
      hintTimer = STAGE_HINT_SECONDS;
    }
    hintTimer = Math.max(0, hintTimer - dt);
    const stage = race.course.stages[p.stage];
    return hintTimer > 0 && stage?.hint ? `${stage.icon} ${stage.hint}` : "";
  }

  function update(dt, focus) {
    if (!race) return;
    const p = focus || race.racers[0];
    // Countdown.
    const cd = $("countdown");
    if (race.phase === "countdown") {
      const n = Math.ceil(-race.time);
      if (n !== lastCount) {
        lastCount = n;
        cd.textContent = String(n);
        cd.className = "show";
        audio.play("countdown");
      }
    } else if (lastCount !== 0 && race.time < 1.2) {
      lastCount = 0;
      cd.textContent = "GO!";
      cd.className = "show go";
      audio.play("go");
    } else if (race.time >= 1.2) {
      cd.className = "";
    }
    $("rank").textContent = String(p.rank);
    $("rank-box").dataset.rank = String(p.rank);
    if (race.mode === "survival") {
      const left = Math.max(0, race.survivalTime - Math.max(0, race.time));
      $("time").textContent = `のこり ${Math.ceil(left)}びょう`;
      $("rank").textContent = String(race.racers.filter((r) => !r.out).length);
    } else if (race.mode === "plaza") {
      $("time").textContent = "アニマルひろば";
    } else {
      const t = p.finished ? p.finishTime : Math.max(0, race.time);
      $("time").textContent = formatTime(t);
    }
    // Progress strip.
    if (race.mode !== "plaza" && race.mode !== "survival") {
      const span = race.course.finishZ - race.course.startZ;
      for (const m of markers) {
        if (!m.dataset.index) continue;
        const r = race.racers[Number(m.dataset.index)];
        const t = Math.max(0, Math.min(1, (r.progress > 1e5 ? race.course.finishZ : r.progress) - race.course.startZ) / span);
        m.style.left = `${(Math.max(0, Math.min(1, ((r.finished ? race.course.finishZ : r.progress) - race.course.startZ) / span)) * 100).toFixed(2)}%`;
        if (m.textContent !== animalOf(r.animal).icon) m.textContent = animalOf(r.animal).icon;
        m.classList.toggle("asleep", r.state === "sleep");
        void t;
      }
    }
    // Buttons.
    updateAbility(p);
    updateJump(p);
    const itemSpan = $("item-icon");
    const itemName = p.itemSpin > 0 ? Object.keys(ITEMS)[Math.floor(p.itemSpin * 20) % 10] : p.item;
    itemSpan.textContent = itemName ? ITEMS[itemName].icon : "・";
    $("item-button").classList.toggle("has", Boolean(p.item) && p.itemSpin <= 0);
    $("item-button").title = p.item ? `${ITEMS[p.item].name}：${ITEMS[p.item].help}` : "";
    // Status hints.
    const help = $("status-help");
    updateMeter(p);
    let text = stageHint(p, dt);
    // Walking on the clouds means the wings are not in use yet.
    if (p.move === "fly" && p.grounded && !p.vehicle) text = "🕊️ ジャンプを ポンポン タップすると とべるよ！";
    if (p.state === "sleep") text = "💤 すやすや… ジャンプを れんだで はやく おきよう！";
    else if (p.state === "eaten") text = "🦁 もぐもぐ… ジャンプを れんだで ぬけだそう！";
    else if (p.state === "respawn") text = "チェックポイントから もういちど！";
    else if (p.wall?.solid?.climb && p.animal !== "cat" && race.mode !== "plaza") text = "🐾 ねこなら のぼれる かべだ！";
    else if (p.wall?.solid?.climb && p.animal === "cat" && !p.climbing) text = "🐾 かべに むかって すすむと のぼれるよ";
    else if (!text && p.item && p.itemSpin <= 0 && p.stats.items === 0 && race.time > 2 && race.time < 60) text = `${ITEMS[p.item].icon} ${ITEMS[p.item].name}：X / アイテムボタンで つかう`;
    if (p.item === "bell" && (p.state === "sleep" || p.state === "eaten")) text += "（ベルで すぐ おきられる！）";
    help.textContent = text;
    help.hidden = !text;
    speedLines.classList.toggle("on", p.dash > 0 || p.boost > 0 || p.star > 0);
    if (bannerTimer > 0) {
      bannerTimer -= dt;
      if (bannerTimer <= 0) $("banner").className = "";
    }
  }

  return { setRace, update, banner, show };
}
