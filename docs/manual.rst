===========================
Running TCS in a Browser
===========================

What this is
============

TCS -- tcspecial, the flight software, with tcs-sim, which stands in for a
vehicle's hardware, and tcs-moc, a ground station -- runs on Linux. This
repository runs the same programs, built from the same source, in a web
page: nothing to install, and nothing to build for whoever opens the page.
It is for showing TCS to anyone with a browser, not for flying: everything
in it is simulated.

It is published at https://vomlehn.github.io/tcswebasm/: see
`Publishing it`_.

Getting started
===============

#. Open https://vomlehn.github.io/tcswebasm/ in a browser, on a computer
   or a phone. The browser must allow service workers. The page is checked
   in Chrome before each publication.
#. The first time, the page says *Setting up the page* and loads itself
   again, once: see `Serving it`_ for why. Then the thermostat's windows
   appear, one under another.
#. Follow `The thermostat`_'s steps to watch it work, or pick another
   example from the links at the top of the page.
#. To see what the programs print, open the browser's console (F12 in
   most browsers, then *Console*).

Nothing is installed, and closing the page stops everything in it.

What runs
=========

Six of tcspecial's examples, chosen by the page's address. The links at
the top of the page switch between them. An address naming an example
the page does not run, or naming one twice, runs nothing: the page says
so in place of the example's description, and lists the names it runs.

.. list-table:: The examples the page runs
   :header-rows: 1
   :widths: 16 26 58

   * - Example
     - Address
     - What it shows
   * - Thermostat
     - the page's own, or ``?example=thermostat``
     - tcspecial holding a zone's temperature in a band with two heaters,
       commanded from tcs-moc: see `The thermostat`_
   * - Lunar lander
     - ``?example=lander``
     - two tcspecials flying a lander you steer, seen from the ground 1.3 s
       late: see `The lunar lander`_
   * - Xmas Lander
     - ``?example=xmas-lander``
     - the lunar lander as Santa's sleigh, with a pad twice as wide and
       landing limits twice as forgiving: see `Xmas Lander`_
   * - Beacon
     - ``?example=beacon``
     - what the ground knows of a vehicle from its beacons alone: see `The
       beacon`_
   * - Tees
     - ``?example=tees``
     - data copied and dropped aboard: see `The small examples`_
   * - Minimal
     - ``?example=minimal``
     - one device, its telemetry going to the ground: see `The small
       examples`_

The thermostat
--------------

The thermostat example, as ``make runmocy
TCSPECIAL_CONFIG_FILE=examples/thermostat/thermostat`` runs it on a desk,
under ``simulate: all``, which its simulator file states. The page starts
tcs-moc, the ground station;
tcs-moc starts tcs-sim and waits for it to say it is ready, then starts
tcspecial, whose supervisor starts it again as its child, exactly as on
Linux. Their windows are drawn in the page, one under another:

* tcs-sim's, with a panel for each simulated device: the three
  temperature sensors and the two heaters.
* tcs-moc's, with the command link, the beacon and a panel for each data
  handler.
* tcs-moc's plot of the zone's temperature against the thermostat's band.

To watch the thermostat work:

#. In tcs-moc's window, press **Connect**. tcspecial answers with its
   configuration's checksum, which matches the window's.
#. In tcs-sim's window, press **Enable** on each device: the sensors start
   reporting and the heaters can be driven.
#. In tcs-moc's window, press **Enable** on each data handler. Readings
   arrive in the panels, and the plot draws the temperature, which tcspecial
   holds within the band by switching the heaters.

The beacon
----------

``?example=beacon`` runs the beacon example's own window, which shows what
a ground station knows of a vehicle without asking it anything: whether
it is beaconing, which build it is and which configuration it serves.
Press **Start tcspecial** and the beacons arrive, the indicator lit; press
**Stop tcspecial** and they cease, the indicator going out a little after.

The small examples
------------------

``?example=tees`` and ``?example=minimal`` run tcs-moc on those examples
exactly as the thermostat runs, and are watched the same way: Connect,
Enable each device in tcs-sim's window, and Enable each data handler in
tcs-moc's. ``tees`` copies a command back to the ground, copies a reading
aboard and drops data; ``minimal`` is one device whose telemetry goes to
the ground. See tcspecial's ``examples/README.md`` for each.

The other examples need what a page has not got: a kernel device (gpio,
can, iio), a serial line (battery), or a program in Python (consolidator,
descent and the examples watched through Yamcs).

The lunar lander
----------------

The lander example: two tcspecials, ``lander-a`` flying the X axis and
``lander-b`` the Y, and one tcs-sim simulating both in one world. On Linux
its ground station is ``lander_yamcs.py``, through Yamcs; neither Python
nor Yamcs runs in a page, so the page runs ``lander-station``, the
example's ground station in Rust, which does the same without them and
runs on Linux as well (``make run-lander-station`` in tcspecial). It makes
a landscape at random, starts tcs-sim and
waits for it to be ready, then starts both tcspecials and sends each
CONNECT until it answers with its configuration's checksum. Everything
between it and the vehicles is held 1.3 s each way, the time light takes
between the Moon and the Earth. Two windows are drawn:

* tcs-sim's, with the lander's pane -- the landscape, the lander, its
  values and the joystick it is flown with -- and a panel for each
  simulated device.
* lander-station's, with the lander as the vehicles report it: the same
  landscape, the stars as lander-a sends them down, the lander where it was
  last said to be, carried on between reports, its values, its fuel, the
  joystick as it was held, and whether it has landed or crashed.

To fly it:

#. The lander starts falling as soon as the vehicles ask the simulator for
   their first readings, before anyone flies it, so the first flight
   crashes. The lander starts again at the top left by itself a few
   seconds after each crash, and 10 s after each landing it stays on the
   pad for, with tcs-sim's Autoland flying it each time, until someone
   takes the joystick. **Restart** in lander-station's window starts it
   again at once.
#. In tcs-sim's window, press **Autoland** for the autopilot to land it, or
   hold the button down in the joystick's middle square and drag along an
   arm: left or right for the side thrusters, up for the engine. The
   autopilot gives up while the lander lies crashed, so press it while the
   lander flies.

What each program prints is in the browser's console.

Xmas Lander
-----------

``?example=xmas-lander`` runs the lunar lander as Santa's sleigh: the
same two tcspecials, ``lander-a`` and ``lander-b``, and the same
lander-station, started from tcspecial's
``examples/xmas-lander/xmas-lander-sim.yaml`` rather than the lander's
own simulator file, as ``make run-xmas-lander-station`` does on Linux.
That file draws the lander as a sleigh with Santa in it, sparkles where
the engine and thrusters fire, and a crash as scattered presents. Its
pad is twice as wide as the lunar lander's, 180 m, and it lands at up to
twice the lunar lander's speeds: 12.2 m/s down and 4.88 m/s across. It
is flown, and starts again, exactly as `The lunar lander`_ says.

On a phone
==========

Each window is scaled down to fit the screen, and the page scrolls from
one window to the next. tcs-sim's window, in the lander example, is scaled
so that its lander pane fits -- the picture, the values, the joystick and
the buttons -- and its device panels are beside it, a sideways swipe away.
A swipe anywhere scrolls, but one that starts on the joystick, which flies
the lander. A window says which part of it must fit, and which keeps its
touches, with tcs-ui's ``windows::regions``.

What a page cannot do
=====================

* Lock memory into RAM. The page starts tcspecial with ``--no-memlock``, as
  a desk whose limit on locked memory is too small does. On Linux tcspecial
  locks its memory as always.
* Reach hardware. GPIO lines, I2C devices and SPI peripherals are reached
  only where they are simulated, at their ``sim_address``. Unix-domain
  sockets, and the ``process`` computation, which runs a program of its
  own, are Linux's alone.
* Keep a telemetry log. tcslog, which writes it, is built on the standard
  library's files and clock, so the page takes the ``log`` section out of
  the configurations it loads.
* Close a window from its frame. A page's windows have no title bar:
  tcs-moc's **Quit** ends the run, as on Linux.
* Recover from a panic. A page's WebAssembly cannot unwind, so a panic in
  any program ends the page.

Troubleshooting
===============

The page stays on "Setting up the page"
  The page says *Setting up the page; if nothing appears, load it again.
  This browser must allow service workers, which a private window may
  not.* It is waiting for its service worker, which it needs to share
  memory between its threads (see `Serving it`_). Load the page again. If
  the message stays, open the page in an ordinary window rather than a
  private one, or in another browser. The console may say why, on a line
  starting ``coi.js:``.

The page shows no windows, and says *There is no example "NAME" here*
  The address's ``?example=`` names an example the page does not run,
  often through a typing mistake or an old link. Pick one from the links
  at the top of the page; the message lists the names. *The address
  names an example more than once* means ``example=`` appears twice in
  the address: keep one.

The page looks like an older version of itself
  The page's service worker has the browser check each of the page's
  files with the server before using a cached copy, so a page published
  since it was last loaded is fetched whole (see `Serving it`_). A
  browser that has not loaded the page since this was added still has
  the older service worker for one load: load the page again.

The windows are there, but no readings arrive
  Nothing is enabled until you enable it. Press **Connect** in tcs-moc's
  window, **Enable** on each device in tcs-sim's, and **Enable** on each
  data handler in tcs-moc's, as `The thermostat`_ says.

The lander crashes as soon as the page opens
  It starts falling before anyone flies it, so the first flight always
  crashes. It starts again by itself; press **Autoland** or take the
  joystick, as `The lunar lander`_ says.

Everything stops
  When the console shows ``panicked at`` with a file and line, a program
  panicked, which ends the whole page: see `What a page cannot
  do`_. Load the page again. If it happens again, report it at
  https://github.com/vomlehn/tcswebasm/issues with the console's text
  from ``panicked at`` on.

``make check`` stops, naming tcs-helpers
  It says *No tcs-helpers checkout at ...: clone
  https://github.com/vomlehn/tcs-helpers beside this repository, or set
  TCS_HELPERS to where it is.* Clone tcs-helpers beside this repository,
  as the message says.

How the programs run in a page
==============================

A page has no processes, no sockets and no files. What the programs ask of
the system goes through ``tcsos``, in tcspecial's repository, which on
Linux is Linux and in a page is the page's own substitutes:

Programs
  Each program -- tcs-moc, lander-station, the beacon window, tcs-sim,
  tcspecial and its supervisor's child, segsend -- is a
  function the page registers under its name and starts on a thread of its
  own, with its own arguments, variables, directory and stop flag. A stop
  asked of a program is what SIGTERM is on Linux. A program's statics are
  its own too, where its code says so with ``tcsos::local``: tcspecial's
  stop flags and state, which every tcspecial in the page would otherwise
  share. When a program ends its sockets close, as a process's do, and
  what it started to die with it is asked to stop.

Threads
  Each is a Web Worker sharing the page's memory, which needs the page to be
  cross-origin isolated: see `Serving it`_.

Sockets
  UDP and TCP are queues in the page's memory, at the addresses the
  configurations give, on one host. A program waits on them as it waits on
  sockets on Linux. An app node's interfaces are TCP connections of the
  page's, carrying the same packets as on Linux: four bytes of length, then
  that many bytes.

Windows
  A page draws on its own thread alone, and every program runs on a
  worker; so a program sends the part of it that makes a window to the
  page's thread, and waits there for the window to close. Each window has a
  canvas of its own, shown while the window is. The page's thread never
  waits for a lock or a message: it takes either by trying until it is
  free, which a lock the windows share, held for a moment, soon is.

Output
  What a program prints, on its standard output or error, is shown in the
  browser's console a line at a time.

Files
  Held in the page's memory. The examples' configurations are put there
  before anything starts; what the programs write is kept for as long as
  the page is open.

Building from the source
========================

Only for changing the page or running it from your own machine; opening
the published page needs none of this.

Building it
-----------

It needs tcspecial's repository beside this one, nightly Rust with the
standard library's source and the WebAssembly target, and the
``wasm-bindgen`` command at the version the crate pins:

.. code-block:: console

   $ rustup toolchain install nightly
   $ rustup component add rust-src --toolchain nightly
   $ rustup target add wasm32-unknown-unknown --toolchain nightly
   $ cargo install wasm-bindgen-cli --version 0.2.129
   $ make build

Nightly, because threads need the standard library rebuilt with atomic
instructions and shared memory, which ``-Z build-std`` does. The page and
its WebAssembly are in ``web/``.

Serving it
----------

.. code-block:: console

   $ make serve

serves ``web/`` at http://127.0.0.1:8000 with the two headers that make a
page cross-origin isolated, ``Cross-Origin-Opener-Policy: same-origin`` and
``Cross-Origin-Embedder-Policy: require-corp``, without which a page's
workers cannot share its memory. Open it, and the browser's console to
see what the programs print.

Any server that sends those headers will do. One that cannot, such as
GitHub Pages, still works: ``web/coi.js``, which the page loads first,
installs itself as the page's service worker and loads the page again
through it, once; the service worker adds the two headers to everything
the page and its workers fetch. Until then the page says it is setting
up.

The service worker also has the browser check each of the page's own
files with the server before using a copy it cached: an unchanged file
costs a short "not modified" answer. The files keep their names from one
publication to the next, and GitHub Pages lets a browser keep each for
ten minutes without checking, so without this a page published in that
time could be put together from new files and old, such as a new
``index.html`` with the WebAssembly from before. A browser that refuses service workers, as some private windows do,
cannot run the page from such a server.

Publishing it
-------------

``.github/workflows/pages.yml`` builds the page on GitHub and publishes
``web/`` as the repository's GitHub Pages site on every push to main. It
builds from tcspecial's main, checked out beside this repository, with
the dated nightly the workflow names and the ``wasm-bindgen`` that
``Cargo.lock`` names. A change to tcspecial alone is published by running
the workflow by hand, from the repository's Actions tab or with:

.. code-block:: console

   $ gh workflow run pages.yml

The page is published only once it has been seen to start every example.
Before publishing, the workflow runs ``check-page.mjs``, which serves
``web/`` the way GitHub Pages does, with no isolation headers, and loads
each example in headless Chrome. An example passes when the page is
isolated, through ``web/coi.js``, and its windows are shown and drawn
with nothing thrown or panicking, in the page or its workers. Two more
checks follow: that an address naming an example the page does not run
shows no windows and says why, and that the service worker never gives
the page a cached file the server has changed since. Any
failure stops the run, and the site already published stays as it was.
After publishing, the workflow deletes the build caches and uploads of
the page that the next run will not need.

The same check runs at home, given Node 22 and Chrome, once the page is
built:

.. code-block:: console

   $ make page-check
