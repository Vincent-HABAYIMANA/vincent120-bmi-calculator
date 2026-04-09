/**
 * BMI Calculator — Frontend Script
 * Author : Vincent Habayimana
 * Handles: unit toggle, form submit (fetch API),
 *          result display, ring animation, scale marker,
 *          history clearing, theme toggle.
 */

"use strict";

/* ============================================================
   1. THEME TOGGLE
   ============================================================ */
const html      = document.documentElement;
const themeBtn  = document.getElementById("themeBtn");
const themeIcon = document.getElementById("themeIcon");

// Load saved preference or default to dark
const savedTheme = localStorage.getItem("bmi-theme") || "dark";
html.setAttribute("data-theme", savedTheme);
themeIcon.textContent = savedTheme === "dark" ? "☀" : "☽";

themeBtn.addEventListener("click", () => {
  const current = html.getAttribute("data-theme");
  const next    = current === "dark" ? "light" : "dark";
  html.setAttribute("data-theme", next);
  localStorage.setItem("bmi-theme", next);
  themeIcon.textContent = next === "dark" ? "☀" : "☽";
});


/* ============================================================
   2. UNIT TOGGLE (Metric ↔ Imperial)
   ============================================================ */
const btnMetric    = document.getElementById("btnMetric");
const btnImperial  = document.getElementById("btnImperial");
const metricInputs = document.getElementById("metricInputs");
const imperialInputs = document.getElementById("imperialInputs");

let currentUnit = "metric";

function switchUnit(unit) {
  currentUnit = unit;

  if (unit === "metric") {
    btnMetric.classList.add("active");
    btnImperial.classList.remove("active");
    metricInputs.classList.remove("hidden");
    imperialInputs.classList.add("hidden");
  } else {
    btnImperial.classList.add("active");
    btnMetric.classList.remove("active");
    imperialInputs.classList.remove("hidden");
    metricInputs.classList.add("hidden");
  }

  // Clear errors when switching units
  hideErrors();
}

btnMetric.addEventListener("click",   () => switchUnit("metric"));
btnImperial.addEventListener("click", () => switchUnit("imperial"));


/* ============================================================
   3. FORM SUBMISSION — Send to Flask backend via fetch()
   ============================================================ */
const bmiForm    = document.getElementById("bmiForm");
const calcBtn    = document.getElementById("calcBtn");
const btnText    = calcBtn.querySelector(".btn-text");
const btnLoader  = document.getElementById("btnLoader");
const resultPanel = document.getElementById("resultPanel");
const calcCard   = document.getElementById("calcCard");

bmiForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideErrors();

  // ── Build payload based on active unit ──
  let payload = { unit: currentUnit };

  if (currentUnit === "metric") {
    payload.weight = document.getElementById("weight_kg").value.trim();
    payload.height = document.getElementById("height_cm").value.trim();
  } else {
    payload.weight       = document.getElementById("weight_lbs").value.trim();
    payload.feet         = document.getElementById("height_ft").value.trim();
    payload.inches_part  = document.getElementById("height_in").value.trim();
    payload.height       = (parseFloat(payload.feet || 0) * 12 +
                             parseFloat(payload.inches_part || 0)).toString();
  }

  // ── Show loader ──
  setLoading(true);

  try {
    const response = await fetch("/calculate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      // Show validation errors returned by Flask
      const errors = data.errors || [data.error || "Something went wrong."];
      showErrors(errors);
      return;
    }

    // ── Display result ──
    displayResult(data);

  } catch (err) {
    showErrors(["Network error. Please check your connection and try again."]);
    console.error("Fetch error:", err);
  } finally {
    setLoading(false);
  }
});


/* ============================================================
   4. DISPLAY RESULT
   ============================================================ */
function displayResult(data) {
  const { bmi, category, ideal } = data;

  // ── Populate values ──
  document.getElementById("bmiValue").textContent    = bmi;
  document.getElementById("resultMessage").textContent = category.message;
  document.getElementById("idealRange").textContent  =
    `Healthy range for your height: ${ideal.min} – ${ideal.max} kg`;

  // ── Category badge ──
  const badge = document.getElementById("categoryBadge");
  badge.textContent  = `${category.emoji}  ${category.label}`;
  badge.className    = `category-badge badge-${category.color}`;

  // ── Ring animation ──
  animateRing(bmi, category.color);

  // ── Scale marker ──
  animateMarker(bmi);

  // ── Tips ──
  const tipsEmoji = document.getElementById("tipsEmoji");
  const tipsList  = document.getElementById("tipsList");
  tipsEmoji.textContent = category.emoji;
  tipsList.innerHTML = category.tips
    .map(tip => `<li>${tip}</li>`)
    .join("");

  // ── Show result panel, hide calc card ──
  calcCard.classList.add("hidden");
  resultPanel.classList.remove("hidden");

  // Smooth scroll to result
  resultPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}


/* ============================================================
   5. SVG RING ANIMATION
   ============================================================ */
function animateRing(bmi, colorClass) {
  const ringFill  = document.getElementById("ringFill");
  const circumference = 2 * Math.PI * 50; // r=50 → ~314

  // Clamp BMI to visual range 10–45 for display purposes
  const clamped = Math.min(Math.max(bmi, 10), 45);
  const pct     = (clamped - 10) / (45 - 10);  // 0 → 1
  const offset  = circumference * (1 - pct);

  // Remove old colour classes
  ringFill.classList.remove("ring-blue", "ring-green", "ring-yellow", "ring-red");
  ringFill.classList.add(`ring-${colorClass}`);

  // Trigger animation via requestAnimationFrame
  ringFill.style.strokeDashoffset = circumference; // reset
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      ringFill.style.strokeDashoffset = offset;
    });
  });
}


/* ============================================================
   6. BMI SCALE MARKER ANIMATION
   ============================================================ */
function animateMarker(bmi) {
  const marker = document.getElementById("scaleMarker");
  /*
   * Scale spans BMI 16 → 40 visually.
   * Segments: 16-18.5 (blue), 18.5-25 (green), 25-30 (yellow), 30-40 (red)
   */
  const minBMI = 16;
  const maxBMI = 40;
  const clamped = Math.min(Math.max(bmi, minBMI), maxBMI);
  const pct = ((clamped - minBMI) / (maxBMI - minBMI)) * 100;

  // Delay for visual drama
  setTimeout(() => {
    marker.style.left = `${pct}%`;
  }, 300);
}


/* ============================================================
   7. RECALCULATE BUTTON
   ============================================================ */
const recalcBtn = document.getElementById("recalcBtn");

recalcBtn.addEventListener("click", () => {
  resultPanel.classList.add("hidden");
  calcCard.classList.remove("hidden");
  calcCard.scrollIntoView({ behavior: "smooth", block: "start" });

  // Reset ring to zero
  const ringFill = document.getElementById("ringFill");
  ringFill.style.strokeDashoffset = 314;
});


/* ============================================================
   8. ERROR HELPERS
   ============================================================ */
const errorBox  = document.getElementById("errorBox");
const errorList = document.getElementById("errorList");

function showErrors(errors) {
  errorList.innerHTML = errors.map(e => `<li>${e}</li>`).join("");
  errorBox.classList.remove("hidden");

  // Shake the form
  bmiForm.style.animation = "none";
  bmiForm.offsetHeight;    // reflow
  bmiForm.style.animation = "shake 0.4s ease";
}

function hideErrors() {
  errorBox.classList.add("hidden");
  errorList.innerHTML = "";
}

// Inject shake keyframe
const shakeStyle = document.createElement("style");
shakeStyle.textContent = `
  @keyframes shake {
    0%,100% { transform: translateX(0); }
    20%     { transform: translateX(-6px); }
    40%     { transform: translateX(6px); }
    60%     { transform: translateX(-4px); }
    80%     { transform: translateX(4px); }
  }
`;
document.head.appendChild(shakeStyle);


/* ============================================================
   9. LOADING STATE
   ============================================================ */
function setLoading(loading) {
  if (loading) {
    btnText.classList.add("hidden");
    btnLoader.classList.remove("hidden");
    calcBtn.disabled = true;
  } else {
    btnText.classList.remove("hidden");
    btnLoader.classList.add("hidden");
    calcBtn.disabled = false;
  }
}


/* ============================================================
  10. CLEAR HISTORY
   ============================================================ */
const clearHistoryBtn = document.getElementById("clearHistoryBtn");

if (clearHistoryBtn) {
  clearHistoryBtn.addEventListener("click", async () => {
    try {
      const res = await fetch("/clear-history", { method: "POST" });
      if (res.ok) {
        const section = document.getElementById("historySection");
        if (section) {
          section.style.transition = "opacity 0.4s ease";
          section.style.opacity = "0";
          setTimeout(() => section.remove(), 400);
        }
      }
    } catch (err) {
      console.error("Could not clear history:", err);
    }
  });
}


/* ============================================================
  11. KEYBOARD SHORTCUT — Enter key triggers submit
   ============================================================ */
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && document.activeElement.tagName === "INPUT") {
    bmiForm.dispatchEvent(new Event("submit"));
  }
});


/* ============================================================
  12. INPUT VALIDATION FEEDBACK — live border colour
   ============================================================ */
document.querySelectorAll(".input-wrap input").forEach(input => {
  input.addEventListener("input", function () {
    if (this.value && parseFloat(this.value) > 0) {
      this.style.borderColor = "";
    }
  });
});
