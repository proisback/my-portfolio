<!doctype html>
<html lang="en-IN" class="no-js">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Hundred Ridges: small-group treks in the Indian Himalaya</title>
  <meta name="description" content="Six treks in Uttarakhand and Himachal Pradesh, ten trekkers at most. Answer seven questions and see which trek suits your fitness, your leave and your month, and which do not.">
  <meta name="robots" content="noindex">
  <meta name="theme-color" content="#1C2430">
  <meta name="color-scheme" content="light">
  <meta property="og:title" content="Hundred Ridges: the right Himalayan trek for your legs, your leave and your month">
  <meta property="og:description" content="Small-group treks in Uttarakhand and Himachal Pradesh. A matcher that ranks six treks for you and says plainly which ones are not for you this time.">
  <meta property="og:type" content="website">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' fill='%231C2430'/%3E%3Cpath d='M3 24l8-11 5 6 4-5 9 10' fill='none' stroke='%239DB8C7' stroke-width='2'/%3E%3Cpath d='M3 18l8-11 5 6 4-5 9 10' fill='none' stroke='%23C2385A' stroke-width='2'/%3E%3C/svg%3E">
  <script>document.documentElement.className = 'js';</script>
  <link rel="stylesheet" href="../../shared/motion.css">
  <link rel="stylesheet" href="../../shared/nav/nav.css">
  <link rel="stylesheet" href="../../shared/parts/parts.css">
  <link rel="stylesheet" href="./styles/main.css">
</head>
<body>
  <svg class="defs" width="0" height="0" aria-hidden="true" focusable="false">
    <symbol id="sheet" viewBox="0 0 1000 1000">
      <path class="c-grid" d="{{gridLines}}"/>
      <path class="c-minor" d="{{contoursMinor}}"/>
      <path class="c-index" d="{{contoursIndex}}"/>
    </symbol>
  </svg>

  <a class="skip" href="#match">Skip to the trek matcher</a>

  <nav data-studio-nav aria-label="Page sections">
    <ul>
      <li><a href="#walk" data-icon-anim="draw"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 19l6-9 4 5 3-4 7 8"/><path d="M4 21h16"/></svg><span>The walk</span></a></li>
            <li><a href="#how" data-icon-anim="draw"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5z"/><path d="M9 9h6"/><path d="M9 13h6"/></svg><span>How</span></a></li>
      <li><a href="#request" data-icon-anim="bounce"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18v12H3z"/><path d="M3 7l9 6 9-6"/></svg><span>Request</span></a></li>
    </ul>
  </nav>

  <div data-nav-page>
  <header class="mast">
    <a class="mast__mark" href="#top" aria-label="Hundred Ridges, top of page">
      <svg viewBox="0 0 40 24" width="40" height="24" aria-hidden="true"><path d="M1 22l10-13 6 7 5-6 17 12" fill="none" stroke="currentColor" stroke-width="1.5"/><path class="mast__ridge" d="M1 15l10-13 6 7 5-6 17 12" fill="none" stroke-width="1.5"/></svg>
      <span>Hundred Ridges</span>
    </a>
  </header>

  <main id="top">
    <section class="hero" id="intro" data-nav-label="Start" aria-labelledby="hero-h">
      <div class="hero__text">
        <h1 id="hero-h" data-collapsing-title>The right Himalayan trek for your legs, your leave and your month.</h1>
        <p class="hero__lede">Ten trekkers at most. Two leaders with every group. Six routes in Uttarakhand and Himachal Pradesh, on fixed departures from March to November.</p>
        <p class="hero__actions">
          <a class="btn" href="#match">Find your trek</a>
          <a class="link" href="#walk">Walk Hampta Pass day by day</a>
        </p>
      </div>
      <dl class="hero__legend">
        <div><dt>Sheet</dt><dd>HR 06, Kullu and Lahaul</dd></div>
        <div><dt>Drawn as</dt><dd>100 ridge lines, south to north</dd></div>
        <div><dt>Marked</dt><dd><span class="hero__key" aria-hidden="true"></span>Hampta Pass route, about {{routeKm}} km</dd></div>
        <div><dt>Highest</dt><dd>Hampta Pass, about 4,270 m, on day 3</dd></div>
        <div><dt>Season</dt><dd>March to November, Saturday departures</dd></div>
        <div><dt>Note</dt><dd>Illustrative terrain, not for navigation</dd></div>
      </dl>
      <div class="hero__art" aria-hidden="true">
        <svg class="hero__sheet" viewBox="0 300 1000 420" preserveAspectRatio="xMidYMid slice"><use href="#sheet" width="1000" height="1000"/></svg>
        <canvas class="hero__canvas"></canvas>
      </div>
    </section>

    <section class="walk" id="walk" data-nav-label="The walk" aria-labelledby="walk-h">
      <div class="walk__intro">
        <h2 id="walk-h">Hampta Pass, day by day</h2>
        <p>Five days from a birch valley in Kullu, over a 4,270 m pass, into the cold desert of Lahaul. This is our most walked route. It is not the gentlest first trek: that is {{gentlest}}. Here is all of it before you decide. Distances and heights are approximate.
          <span class="walk__how walk__how--3d">Scroll to walk the route, or drag the height profile.</span>
          <span class="walk__how walk__how--flat">Drag the height profile to move along the route.</span>
        </p>
      </div>

      <div class="walk__banner" id="walk-banner"></div>

      <div class="walk__track">
        <div class="walk__stage">
          <div class="walk__view">
            <svg class="map" viewBox="0 0 1000 1000" role="img" aria-labelledby="map-title map-desc">
              <title id="map-title">Contour map of the Hampta Pass route</title>
              <desc id="map-desc">The route runs from Jobra in the south-west up a valley past Chika and Balu ka Ghera, crosses the main ridge at Hampta Pass, 4,270 metres, and descends past Shea Goru to Chhatru in the north-east.</desc>
              <use href="#sheet" width="1000" height="1000"/>
              <path class="map__route" d="{{routeD}}"/>
              <g class="map__marks">
        {{campsSvg}}
        {{peaksSvg}}
              </g>
              <g class="map__you" transform="translate(140 885)"><circle r="15"/><circle r="6"/></g>
            </svg>
            <canvas class="walk__canvas" aria-hidden="true"></canvas>
            <p class="walk__loading" id="walk-loading" role="status" hidden>Loading the 3D sheet</p>
            <div class="walk__labels" aria-hidden="true"></div>
            <p class="walk__ref walk__ref--tl" aria-hidden="true">32&deg;15&prime; N</p>
            <p class="walk__ref walk__ref--tr" aria-hidden="true">77&deg;22&prime; E</p>
          </div>

          <ol class="daylog" aria-label="Hampta Pass day log, approximate distances and heights">
          {{dayRows}}
          </ol>

          <div class="scrub">
            <div class="scrub__readout" aria-hidden="true">
              <span class="scrub__km">0.0 km</span>
              <span class="scrub__ele">2,900 m</span>
              <span class="scrub__approx">approximate</span>
            </div>
            <div class="scrub__plot" data-no-swipe role="slider" tabindex="0" aria-label="Position on the Hampta Pass route" aria-valuemin="0" aria-valuemax="{{routeKm}}" aria-valuenow="0" aria-valuetext="Start, Jobra, 2,900 metres">
              <svg class="scrub__svg" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">
                <path class="scrub__area" d="{{profArea}}"/>
                <path class="scrub__line" d="{{profLine}}"/>
                <clipPath id="walked"><rect class="scrub__clip" x="0" y="0" width="0" height="200"/></clipPath>
                <path class="scrub__line scrub__line--done" d="{{profLine}}" clip-path="url(#walked)"/>
              </svg>
              <ul class="scrub__camps" aria-hidden="true">
          {{profCamps}}
              </ul>
              <div class="scrub__handle" aria-hidden="true"><span></span></div>
            </div>
            <div class="scrub__days" aria-hidden="true">{{dayTicks}}</div>
          </div>
        </div>
      </div>
    </section>

    <section class="match" id="match" data-nav-label="Find your trek" aria-labelledby="match-h">
      <div class="match__intro">
        <h2 id="match-h">Six treks. Some of them are not for you this year.</h2>
        <p>Answer seven questions. The ranking below changes as you answer, with the reason for every position and a plain note on each trek that does not fit. Nothing here is hidden: the rules and the points are at the bottom of the form.</p>
      </div>

      <div class="match__cols">
        <form class="matcher" id="matcher" novalidate data-focus-mode>
          <fieldset class="q">
            <legend>Which month can you go?</legend>
            <div class="seg seg--months">{{monthCells}}</div>
          </fieldset>

          <div class="q q--pair">
            <div class="field">
              <label for="m-days">Days of leave</label>
              <div class="stepper">
                <button type="button" data-step="-1" aria-label="One day fewer">&minus;</button>
                <input id="m-days" name="days" type="number" min="3" max="21" value="9" inputmode="numeric" aria-describedby="m-days-hint">
                <button type="button" data-step="1" aria-label="One day more">+</button>
              </div>
              <p class="hint" id="m-days-hint">From leaving home to being back. Count the weekends.</p>
              <p class="err" id="m-days-err" hidden></p>
            </div>
            <div class="field">
              <label for="m-group">How many of you</label>
              <div class="stepper">
                <button type="button" data-step="-1" aria-label="One person fewer">&minus;</button>
                <input id="m-group" name="group" type="number" min="1" max="10" value="2" inputmode="numeric" aria-describedby="m-group-hint">
                <button type="button" data-step="1" aria-label="One person more">+</button>
              </div>
              <p class="hint" id="m-group-hint">A group is ten, so that is the most we can place.</p>
              <p class="err" id="m-group-err" hidden></p>
            </div>
          </div>

          <fieldset class="q">
            <legend>What can you do today, honestly?</legend>
            <div class="steps">
              <label class="steps__cell"><input type="radio" name="fitness" value="1"><span><b>1</b>Walk 5 km in an hour without stopping</span></label>
              <label class="steps__cell"><input type="radio" name="fitness" value="2" checked><span><b>2</b>Jog 3 km without stopping</span></label>
              <label class="steps__cell"><input type="radio" name="fitness" value="3"><span><b>3</b>Jog 5 km in 35 minutes</span></label>
              <label class="steps__cell"><input type="radio" name="fitness" value="4"><span><b>4</b>Run 10 km in 65 minutes</span></label>
            </div>
            <p class="hint">Pick the highest one you could do this weekend, not the one you plan to train for.</p>
          </fieldset>

          <fieldset class="q">
            <legend>Have you finished a trek of three days or more?</legend>
            <div class="seg seg--two">
              <label class="seg__cell"><input type="radio" name="trekked" value="0" checked><span>Not yet</span></label>
              <label class="seg__cell"><input type="radio" name="trekked" value="1"><span>Yes</span></label>
            </div>
            <p class="hint">Carrying a pack and sleeping out, anywhere. Our two demanding routes are not offered as a first trek.</p>
          </fieldset>

          <div class="q">
            <div class="pk-slider" id="alt-slider">
              <label for="m-alt">Highest you have slept or walked</label>
              <output for="m-alt" id="m-alt-out">2,400 m</output>
              <input id="m-alt" name="highest" type="range" min="0" max="5500" step="100" value="2400" aria-describedby="m-alt-hint">
              <div class="pk-slider-scale"><span>Sea level</span><span>5,500 m</span></div>
            </div>
            <p class="hint" id="m-alt-hint">Count nights and walks only. A drive or a flight over a high pass does not count: the body adjusts by spending time up there. A night in Manali is about 2,050 m, Shimla 2,200 m, Leh 3,500 m. Type the exact figure in the box if you know it.</p>
          </div>

          <fieldset class="q">
            <legend>Cold nights in a tent</legend>
            <div class="seg seg--cold">
              <label class="seg__cell"><input type="radio" name="cold" value="1"><span>Above freezing, please</span></label>
              <label class="seg__cell"><input type="radio" name="cold" value="2" checked><span>A few degrees below is fine</span></label>
              <label class="seg__cell"><input type="radio" name="cold" value="3"><span>Minus ten does not worry me</span></label>
            </div>
          </fieldset>

          <details class="assume">
            <summary>The rules behind the ranking, which you can change</summary>
            <div class="assume__body">
              <div class="assume__row">
                <label for="a-travel">Travel days added to every trek</label>
                <input id="a-travel" name="travelDays" type="number" min="0" max="6" value="2" inputmode="numeric">
              </div>
              <div class="assume__row">
                <label for="a-step">Largest step above your highest so far, in metres</label>
                <input id="a-step" name="maxStep" type="number" min="500" max="3500" step="100" value="2000" inputmode="numeric">
              </div>
              <div class="assume__row">
                <label for="a-sleep">Rise in sleeping height above 3,000 m that we flag, in metres</label>
                <input id="a-sleep" name="sleepGuide" type="number" min="300" max="1000" step="50" value="500" inputmode="numeric">
              </div>
              <p class="hint">A trek is ruled out if it is out of season, longer than your leave, two fitness steps beyond you, or full for your group in that month. Being one fitness step short is accepted only on the two easier grades. The two demanding routes are not offered to anyone who has not finished a trek of three days or more. A trek is also ruled out if it climbs more than the step above, unless its highest camp is at or below 3,500 m and you already have the fitness it asks for: then it is offered as a first step with conditions, one more day is counted for the early night, and its fit stops at 60. The rest are ranked out of 100: altitude 30, fitness 25, leave 20, month 15, cold nights 10. A step of more than 1,500 m stops the fit at 75. The height notes are about <button type="button" class="term" data-pk-tip="Acute mountain sickness: headache, nausea and poor sleep from gaining height faster than the body adjusts.">AMS</button>. Night temperatures are approximate house figures for the high camp, not forecasts. The defaults are our house rules, shown for illustration. They are not medical advice.</p>
              <p class="assume__actions"><button type="button" class="link" id="a-reset">Put the house rules back</button> <button type="button" class="link" id="m-reset">Start the seven answers again</button></p>
            </div>
          </details>
          <noscript><p class="note">The matcher needs JavaScript to rank the treks. All six are listed here with their facts, day tables and departures.</p></noscript>
          <p class="match__bar" id="match-bar"><span id="match-bar-text" aria-hidden="true"></span> <a href="#results-h" class="match__bar-go">See ranking</a></p>
        </form>

        <div class="results" role="region" aria-labelledby="results-h">
          <div class="results__head">
            <h3 id="results-h">The six treks</h3>
            <p class="results__sum" id="match-sum" role="status" aria-live="polite"></p>
          </div>
          <figure class="cmp" id="cmp">
            <figcaption class="cmp__cap">All six treks on one height scale, 1,500 to 5,000 m. <span class="cmp__key"><i aria-hidden="true"></i><span id="cmp-you">The dashed line is your highest so far.</span></span></figcaption>
            <ol class="cmp__grid">
            {{cmpCols}}
            </ol>
            <p class="cmp__note">Each profile is drawn to its own length. The small bar marks the highest camp. Heights are approximate and illustrative, not for navigation.</p>
          </figure>
          <aside class="newhigh" id="match-safety" aria-labelledby="newhigh-h">
            <h4 id="newhigh-h">If you have not slept above {{newToHeight}} before</h4>
            <ul>
              <li>Talk to a doctor before you ask for a place if you have a heart or lung condition.</li>
              <li>On the trek, tell a leader as soon as you notice a headache, nausea, dizziness, unusual tiredness or a bad night. Early is better than certain.</li>
              <li>If symptoms get worse, the treatment is to go down. A leader goes down with you.</li>
            </ul>
            <p class="newhigh__note">This applies on every trek here, including the easiest. General information, not medical advice.</p>
          </aside>
          <div class="empty" id="match-empty" hidden>
            <p class="empty__h">Nothing fits those answers.</p>
            <p id="match-empty-why"></p>
            <p class="empty__actions"><button type="button" class="btn btn--ghost" id="match-empty-fix"></button> <a class="link" href="#request" id="match-empty-ask">Ask a leader instead</a></p>
          </div>
          <ol class="treks" id="fits">
        {{trekItems}}
          </ol>
          <div class="outs" id="outs-wrap" hidden>
            <h3 class="outs__h">Not this time</h3>
            <ul class="treks treks--out" id="outs"></ul>
          </div>
        </div>
      </div>
    </section>

    <section class="how" id="how" data-nav-label="How we run it" aria-labelledby="how-h">
      <svg class="how__sheet" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><use href="#sheet" width="1000" height="1000"/></svg>
      <div class="how__inner">
        <h2 id="how-h">How a Hundred Ridges trek is run</h2>
        <dl class="logbook">
          <div><dt>Ten trekkers</dt><dd>Never eleven. Ten people move at one pace, fit round one kitchen tent, and can all be counted at a glance in cloud.</dd></div>
          <div><dt>Two leaders</dt><dd>One walks at the front and one at the back. Both carry a first-aid kit and a <button type="button" class="term" data-pk-tip="A clip for the fingertip that reads blood oxygen and pulse. Leaders use it each evening above 3,000 m.">pulse oximeter</button>. Either one can turn the group around.</dd></div>
          <div><dt>A turn-back time</dt><dd>Every pass day has a time by which we must be on top. If we are not, we go down. It is set the night before and nobody votes on it.</dd></div>
          <div><dt>Slow height</dt><dd>Above 3,000 m the usual guide is to sleep no more than 500 m higher than the night before. {{overCount}} of our six routes go over that on at least one night after the first, because that is where the water and the flat ground are. Each trek page prints its largest rise from its own day table, names the night, and says what the days either side of it are. Both leaders check everyone that evening, and <button type="button" class="term" data-pk-tip="The body adjusting to thinner air. It takes days, not hours, and cannot be trained for at sea level.">acclimatisation</button> decides who goes higher, not the plan.</dd></div>
          <div><dt>Not this time</dt><dd>If the matcher or a leader says a trek does not fit you this year, we say which one does and what would change the answer.</dd></div>
        </dl>

        <div class="asks">
          <h3 class="asks__h">Before you ask</h3>
          <div data-pk-accordion>
            <details class="pk-acc" name="asks">
              <summary>What the indicative price covers</summary>
              <div class="pk-acc-body"><p>Tents, sleeping bags and mats, all meals on the trek, forest permits and the two leaders. Travel to the meeting point, a porter for your own pack and your insurance are separate. The exact list is confirmed with each departure.</p></div>
            </details>
            <details class="pk-acc" name="asks">
              <summary>What you carry each day</summary>
              <div class="pk-acc-body"><p>A day pack of 6 to 8 kg: water, a warm layer, a waterproof, lunch. The packing list you get with a request is written for your trek and month.</p></div>
            </details>
            <details class="pk-acc" name="asks">
              <summary>If the weather closes a pass</summary>
              <div class="pk-acc-body"><p>The leaders decide on the day. The group returns the way it came or takes the lower route, and nobody is asked to vote. A closed pass is part of trekking, so it is not a reason for a refund on the live site.</p></div>
            </details>
            <details class="pk-acc" name="asks">
              <summary>If a leader says no after the call</summary>
              <div class="pk-acc-body"><p>You are told why, which trek would suit you now, and what would change the answer. No money has changed hands at that point.</p></div>
            </details>
          </div>
        </div>
      </div>
    </section>

    <section class="request" id="request" data-nav-label="Request a place" aria-labelledby="request-h">
      <div class="request__intro">
        <h2 id="request-h">Request a place</h2>
        <p>Pick a departure and tell us who is coming. A leader reads every request and calls within two working days to talk through fitness and kit. You pay nothing until after that call.</p>
        <p class="demo-note">Demo site: nothing is sent or stored. A draft of what you type stays in this browser tab so a reload does not lose it.</p>
      </div>

      <div class="request__panel">
        <form class="rform" id="request-form" novalidate data-focus-mode>
          <div class="hp" aria-hidden="true"><label>Leave this field empty <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
          <div class="field" data-field="dep">
            <label for="r-dep">Trek and departure</label>
            <select id="r-dep" name="dep" required aria-describedby="r-dep-err">
              <option value="">Choose a departure</option>
              {{options}}
            </select>
            <p class="err" id="r-dep-err" hidden></p>
          </div>

          <p class="rform__context field--wide" id="r-context" hidden><span class="rform__context-k">From the matcher</span> <span id="r-context-text"></span> <button type="button" class="link" id="r-context-x">Leave this out</button></p>

          <div class="field" data-field="group">
            <label for="r-group">Places</label>
            <div class="stepper">
              <button type="button" data-step="-1" aria-label="One place fewer">&minus;</button>
              <input id="r-group" name="group" type="number" min="1" max="10" value="2" inputmode="numeric" required aria-describedby="r-group-err">
              <button type="button" data-step="1" aria-label="One place more">+</button>
            </div>
            <p class="err" id="r-group-err" hidden></p>
          </div>

          <div class="field" data-field="name">
            <label for="r-name">Your name</label>
            <input id="r-name" name="name" type="text" autocomplete="name" maxlength="80" dir="auto" required aria-describedby="r-name-err">
            <p class="err" id="r-name-err" hidden></p>
          </div>

          <div class="field" data-field="phone">
            <label for="r-phone">Phone</label>
            <input id="r-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="20" required aria-describedby="r-phone-hint r-phone-err">
            <p class="hint" id="r-phone-hint">Ten digits, or with a country code. A leader calls this number.</p>
            <p class="err" id="r-phone-err" hidden></p>
          </div>

          <div class="field" data-field="email">
            <label for="r-email">Email</label>
            <input id="r-email" name="email" type="email" autocomplete="email" inputmode="email" maxlength="120" autocapitalize="none" spellcheck="false" required aria-describedby="r-email-err">
            <p class="err" id="r-email-err" hidden></p>
          </div>

          <div class="field field--wide" data-field="medical">
            <label for="r-med">Anything a leader should know <span class="opt">optional</span></label>
            <textarea id="r-med" name="medical" rows="3" maxlength="600" dir="auto" aria-describedby="r-med-hint"></textarea>
            <p class="hint" id="r-med-hint">Asthma, a knee, medication, a bad time at altitude before. It does not rule you out. It tells us what to carry. 600 characters at most.</p>
          </div>

          <div class="rform__foot">
            <button class="btn" type="submit" id="r-send"><span class="btn__label">Send request</span></button>
            <button type="button" class="link" id="r-clear">Clear the form</button>
            <p class="rform__status" id="r-status" role="status" aria-live="polite"></p>
          </div>

          <div class="senderr" id="r-fail" role="alert" hidden>
            <p><strong>The request did not go.</strong> <span id="r-fail-why">The connection dropped before it was accepted.</span> Nothing you typed has been lost.</p>
            <button type="button" class="btn btn--ghost btn--small" id="r-retry">Send again</button>
          </div>
        </form>

        <div class="confirm" id="confirm" tabindex="-1" hidden>
          <p class="confirm__stamp" aria-hidden="true">Logged</p>
          <h3 class="confirm__h">Request noted, <span data-c="first" dir="auto"></span>.</h3>
          <p>This is what a leader would receive. On the live site a leader calls within two working days. No email is sent from this page.</p>
          <dl class="confirm__dl">
            <div><dt>Trek</dt><dd data-c="trek"></dd></div>
            <div><dt>Departure</dt><dd data-c="date"></dd></div>
            <div><dt>Places</dt><dd data-c="group"></dd></div>
            <div><dt>Name</dt><dd data-c="name" dir="auto"></dd></div>
            <div><dt>Phone</dt><dd data-c="phone"></dd></div>
            <div><dt>Email</dt><dd data-c="email"></dd></div>
            <div><dt>For the leader</dt><dd data-c="medical" dir="auto"></dd></div>
            <div><dt>From the matcher</dt><dd data-c="context"></dd></div>
          </dl>
          <p class="confirm__pack">Your packing list is written for <span data-c="trek2"></span> in <span data-c="month"></span>: <span data-c="packwhy"></span>.</p>
          <p class="confirm__actions">
            <button type="button" class="btn" id="c-download">Download packing list (.txt)</button>
            <button type="button" class="link" id="c-edit">Change this request</button>
          </p>
          <p class="demo-note">Demo site: nothing was sent or stored. The draft in this tab has been cleared.</p>
        </div>
      </div>
    </section>
  </main>

  <footer class="foot">
    <div class="foot__top">
      <p class="foot__name">Hundred Ridges</p>
      <svg class="flags" viewBox="0 0 150 34" width="150" height="34" role="img" aria-label="A string of five prayer flags">
        <path d="M2 4q73 16 146 0" fill="none" stroke="currentColor" stroke-width="1"/>
        <path fill="#2F6FB3" d="M12 7.6l22 3.4-1.6 16-22-3.4z"/>
        <path fill="#F4F6F7" d="M39 11.6l22 1.6-.6 16-22-1.6z"/>
        <path fill="#C6372F" d="M66 13.3h22v16H66z"/>
        <path fill="#2E8C5A" d="M93 13.2l22-1.6.6 16-22 1.6z"/>
        <path fill="#E2AE22" d="M120 11l22-3.4 1.6 16-22 3.4z"/>
      </svg>
    </div>
    <div class="foot__cols">
      <p>Small-group treks in Uttarakhand and Himachal Pradesh. Offices in Manali and Dehradun. Departures run from March to November.</p>
      <p>Prices on this site are indicative and are confirmed with each departure. Registration details appear here on the live site.</p>
      <p>The terrain on this page is drawn in code from a seeded noise field shaped around the route. It is an illustration and must not be used to navigate.</p>
    </div>
    <nav class="foot__nav" aria-label="Footer">
      <a href="#walk">The walk</a>
      <a href="#match">Find your trek</a>
      <a href="#how">How we run it</a>
      <a href="#request">Request a place</a>
      <a href="#top">Back to the top</a>
    </nav>
  </footer>
  </div>

  <dialog class="pk-sheet pk-anim drawer" id="drawer" aria-labelledby="drawer-title">
    <div class="pk-sheet-head">
      <button type="button" class="pk-grab" aria-label="Resize panel"></button>
      <div class="drawer__title">
        <h2 class="pk-sheet-title" id="drawer-title"></h2>
        <p class="drawer__where" id="drawer-where"></p>
      </div>
      <button type="button" class="pk-x" data-pk-close aria-label="Close trek details"></button>
    </div>
    <div class="pk-sheet-body" id="drawer-body"></div>
    <div class="drawer__foot">
      <a class="btn" href="#request" id="drawer-request">Request a place</a>
    </div>
  </dialog>

  <script type="module" src="./src/main.js"></script>
  <script type="module" src="../../shared/badge.js"></script>
</body>
</html>
