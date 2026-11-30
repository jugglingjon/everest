# Phase 0 fact sheet: 1996 Everest disaster

_Draft for review. Generated from the data files in `public/data/` on 30 Nov 2026._

This is the research baseline for the app. It lists who was there, where the camps and landmarks are, what happened and when, and where the sources disagree. Please review the **cast** and **timeline** in particular. Corrections go into the JSON files, and `npm run validate` checks them.

## How this was researched

- **Consulted directly:** the Wikipedia articles *1996 Mount Everest disaster*, *Timeline of the 1996 Mount Everest disaster*, *1996 Indo-Tibetan Border Police expedition*, *Mount Everest* (Southeast Ridge route), the landmark articles, and the biographies of individual climbers (all accessed 30 Nov 2026). Geography comes from the Copernicus GLO-30 terrain model.
- **Not yet consulted directly:** the primary accounts these articles rely on: Krakauer's *Into Thin Air*, Boukreev and DeWalt's *The Climb*, Weathers' *Left for Dead*, Gammelgaard's *Climbing High*, Kasischke's *After the Wind*, Ratcliffe's *A Day to Die For* and the PBS Frontline film *Storm Over Everest*. Krakauer's original *Outside* article is behind a login. Checking key facts against these books is listed for the Phase 8 fact-check.
- **Times:** all times are Nepal time (UTC+5:45) and approximate, as the timeline article itself notes. The app shows them as "about" unless a source gives an exact minute (for example, Boukreev at 1:07 p.m. and Hall's radio call at 4:43 a.m.).
- **Wording:** all narrative text is paraphrased in our own words. The few short quotations are attributed.

## Places

Each place has a position and an altitude. **Documented** positions come from published coordinates. **Derived** positions were placed on the terrain model where the documented altitude falls along the route. **Estimated** and **reconstructed** positions follow descriptions in the accounts and are approximate by nature. Where sources give different altitudes, all are listed.

| Place | Type | Position | Lat, Lon | Altitude shown | Altitudes in sources |
|---|---|---|---|---|---|
| Base Camp | camp | documented | 28.0072, 86.8594 | ≈5,364 m | 5,364 m (wp-places); 5,380 m (wp-everest); 5,300 m (wp-timeline) |
| Khumbu Icefall | landmark | documented | 27.9958, 86.8728 | 5,400–6,000 m | — |
| Camp I | camp | derived | 27.9905, 86.8790 | ≈6,000 m | 5,944 m (wp-disaster); 6,065 m (wp-everest); 6,100 m (wp-timeline) |
| Western Cwm | landmark | documented | 27.9808, 86.8981 | 6,000–6,700 m | — |
| Camp II | camp | derived | 27.9797, 86.9035 | ≈6,500 m | 6,500 m (wp-disaster); 6,500 m (wp-everest); 6,500 m (wp-timeline) |
| Lhotse Face | landmark | derived | 27.9668, 86.9168 | 6,700–7,900 m | — |
| Camp III | camp | derived | 27.9677, 86.9206 | ≈7,300 m | 7,315 m (wp-timeline); 7,470 m (wp-everest, Typical modern position) |
| Yellow Band | landmark | derived | 27.9696, 86.9258 | ≈7,600 m | 7,600 m (copernicus-dem, From the terrain model) |
| Geneva Spur | landmark | derived | 27.9714, 86.9282 | ≈7,800 m | 7,800 m (wp-places, Given as 25,000–26,000 ft) |
| Camp IV · South Col | camp | documented | 27.9740, 86.9310 | ≈7,906 m | 7,906 m (wp-places); 7,900 m (wp-disaster); 7,920 m (wp-everest); 7,926 m (wp-timeline) |
| The Balcony | landmark | derived | 27.9825, 86.9285 | ≈8,400 m | 8,350 m (wp-disaster); 8,400 m (wp-everest); 8,400 m (wp-timeline) |
| South Summit | landmark | documented | 27.9850, 86.9258 | 8,749 m | 8,749 m (wp-disaster); 8,750 m (wp-everest) |
| Hillary Step | landmark | documented | 27.9871, 86.9256 | ≈8,790 m | 8,760 m (wp-disaster); 8,790 m (wp-everest) |
| Summit | site | derived | 27.9890, 86.9257 | 8,849 m | 8,848 m (wp-disaster, Height accepted in 1996); 8,849 m (wp-everest, 2020 survey: 8,848.86 m) |
| North Col | landmark | documented | 28.0158, 86.9250 | 7,020 m | 7,020 m (wp-places) |
| Northeast Ridge | landmark | derived | 27.9929, 86.9300 | 8,564–8,710 m | — |
| Kangshung Face | feature | derived | 27.9800, 86.9420 | — | — |
| Huddle on the South Col | site | reconstructed | 27.9728, 86.9340 | — | — |
| Fischer and Gau | site | estimated | 27.9811, 86.9296 | ≈8,300 m | — |
| Helicopter landing | site | estimated | 27.9885, 86.8815 | ≈6,100 m | — |
| Indo-Tibetan Border Police climbers | site | estimated | 27.9922, 86.9293 | ≈8,600 m | — |

The **South Col route** (`route.json`) has 42 control points traced on the terrain model: along the Khumbu Glacier, up the Icefall, along the floor of the Western Cwm, up the Lhotse Face to Camp III, across the Yellow Band and Geneva Spur to the South Col, then up the Southeast Ridge.

**Terrain note:** the 30 m model rounds off sharp features. Summits are calibrated to their published heights. Ridge points near the top still read lower than documented (for example, the South Summit is about 8,630 m in the model against 8,749 m published), so labels always show documented altitudes.

## Adventure Consultants (19)

New Zealand guiding company led by Rob Hall. Its 1996 Everest expedition had 19 members, including three guides and eight clients.

| Name | Role | Nationality | Age | Summit (10 May) | Outcome |
|---|---|---|---|---|---|
| Rob Hall | Expedition leader and guide | New Zealand | 35 | about 14:30 | **Died** near the South Summit (about 8,750 m) on 11 May |
| Andy Harris | Guide | New Zealand | 31 | about 13:10 | **Died**: disappeared near the South Summit, night of 10–11 May |
| Mike Groom | Guide | Australia | 37 | about 14:30 | Survived: reached Camp IV around midnight |
| Doug Hansen | Client | USA | 46 | about 16:00 | **Died** high on the Southeast Ridge, night of 10–11 May; body never found |
| Yasuko Namba | Client | Japan | 47 | about 14:30 | **Died** on the South Col (about 7,900 m) on 11 May |
| Beck Weathers | Client | USA | 49 | Stopped: vision failed after earlier eye surgery | Survived: survived two nights on the South Col; evacuated by helicopter on 13 May |
| Jon Krakauer | Client and journalist | USA | 42 | about 13:12 | Survived: reached Camp IV at about 6:45 p.m. on 10 May |
| Frank Fischbeck | Client | Hong Kong | 53 | Turned back 03:00, between camp iv and the balcony | Survived |
| Lou Kasischke | Client | USA | 53 | Turned back 11:40, just below the south summit | Survived |
| Stuart Hutchison | Client | Canada | 34 | Turned back 11:40, just below the south summit | Survived |
| John Taske | Client | Australia | 56 | Turned back 11:40, just below the south summit | Survived |
| Ang Dorje Sherpa | Climbing sirdar (lead Sherpa) | Nepal | 26 | about 14:30 | Survived |
| Arita Sherpa | Climbing Sherpa | Nepal | — | — | Survived |
| Chuldum Sherpa | Climbing Sherpa | Nepal | — | — | Survived |
| Kami Sherpa | Climbing Sherpa | Nepal | — | — | Survived |
| Lhakpa Chhiri Sherpa | Climbing Sherpa | Nepal | — | — | Survived |
| Ngawang Norbu Sherpa | Climbing Sherpa | Nepal | — | — | Survived |
| Tenzing Sherpa | Climbing Sherpa | Nepal | — | — | Survived |
| Helen Wilton ⚑ | Base camp manager | — | — | — | Survived |

## Mountain Madness (20)

American guiding company led by Scott Fischer, on its first guided Everest expedition. It also had 19 members, including three guides and eight clients.

| Name | Role | Nationality | Age | Summit (10 May) | Outcome |
|---|---|---|---|---|---|
| Scott Fischer | Expedition leader and guide | USA | 40 | about 15:45 | **Died** on the Southeast Ridge (about 8,300 m) on 11 May |
| Anatoli Boukreev | Lead guide | Kazakhstan / Russia | 38 | 13:07 | Survived: reached Camp IV at about 5 p.m. on 10 May |
| Neal Beidleman | Guide | USA | 36 | about 13:25 | Survived: reached Camp IV around midnight |
| Martin Adams | Client | USA | 47 | about 13:25 | Survived |
| Charlotte Fox | Client | USA | 38 | about 14:20 | Survived: rescued from the South Col by Boukreev, about 3 a.m. on 11 May |
| Lene Gammelgaard ⚑ | Client | Denmark | 34 | about 14:30 | Survived: reached Camp IV around midnight |
| Dale Kruse | Client | USA | 45 | Stopped: altitude illness, possibly hace | Survived |
| Tim Madsen | Client | USA | 33 | about 14:20 | Survived: rescued from the South Col by Boukreev, before 5 a.m. on 11 May |
| Sandy Hill Pittman | Client and correspondent | USA | 41 | about 14:30 | Survived: rescued from the South Col by Boukreev, before 5 a.m. on 11 May |
| Pete Schoening | Client | USA | 68 | Stopped: decided not to make the final push | Survived |
| Klev Schoening | Client | USA | 38 | about 13:40 | Survived: reached Camp IV around midnight |
| Lopsang Jangbu Sherpa ⚑ | Climbing sirdar (lead Sherpa) | Nepal | 23 | about 14:30 | Survived: killed in an avalanche on Everest, 25 September 1996 |
| Ngawang Topche Sherpa | Climbing Sherpa | Nepal | — | — | **Died** of HAPE in a Kathmandu hospital, June 1996 |
| Tashi Tshering Sherpa | Climbing Sherpa | Nepal | — | — | Survived |
| Nawang Dorje Sherpa | Climbing Sherpa | Nepal | — | — | Survived |
| Ngawang Sya Kya Sherpa | Climbing Sherpa | Nepal | — | — | Survived |
| Ngawang Tendi Sherpa | Climbing Sherpa | Nepal | — | — | Survived |
| Tendi Sherpa | Climbing Sherpa | Nepal | — | — | Survived |
| "Big" Pemba Sherpa | Climbing Sherpa | Nepal | — | — | Survived |
| Dr. Ingrid Hunt ⚑ | Base camp doctor | — | — | — | Survived |

## Other expeditions (9)

Climbers, filmmakers and rescuers from other teams whose stories crossed with the two guided expeditions.

| Name | Role | Nationality | Age | Summit (10 May) | Outcome |
|---|---|---|---|---|---|
| Makalu Gau Ming-ho ⚑ | Expedition leader · Taiwanese national expedition | Taiwan | — | about 15:30 | Survived: survived a night in the open; evacuated by helicopter on 13 May |
| Chen Yu-Nan | Climber · Taiwanese national expedition | Taiwan | — | — | **Died** on 9 May after a fall at Camp III |
| David Breashears | Filmmaker and expedition leader · Everest IMAX filming expedition | USA | 40 | — | Survived |
| Ed Viesturs | Climber · Everest IMAX filming expedition | USA | 36 | — | Survived |
| Madan Khatri Chhetri ⚑ | Helicopter pilot · Nepalese Army | Nepal | — | — | Survived |
| Guy Cotter ⚑ | Guide · Adventure Consultants (at Base Camp) | — | — | — | Survived |
| Tsewang Samanla | Subedar, summit team leader · Indo-Tibetan Border Police (north side) | India | — | — | **Died** on the Northeast Ridge (about 8,600 m), 10–11 May |
| Dorje Morup | Lance Naik · Indo-Tibetan Border Police (north side) | India | — | — | **Died** on the Northeast Ridge (about 8,600 m), 10–11 May |
| Tsewang Paljor | Head Constable · Indo-Tibetan Border Police (north side) | India | — | — | **Died** on the Northeast Ridge (about 8,600 m), 10–11 May |

⚑ = details flagged to verify (listed below).

## Timeline

### 0. The 1996 season

_Commercial expeditions gather at Base Camp and spend weeks acclimatizing._

| When | Event | Where | Sources |
|---|---|---|---|
| 9 Apr 12:00 | **Arriving at Base Camp**: Eleven expeditions and more than 300 people set up on the Khumbu Glacier. | Base Camp | `wp-timeline` |
| 16 Apr 08:00 | **Acclimatization rotations**: Climbers move up and down the mountain for weeks so their bodies can adapt. | Camp I | `wp-timeline` |
| 22 Apr 12:00 | **Ngawang Topche falls ill**: A Mountain Madness Sherpa develops high-altitude pulmonary edema. | Base Camp | `wp-disaster`, `wp-timeline` |

### 1. The summit push

_The teams climb from Base Camp to the South Col in four days._

| When | Event | Where | Sources |
|---|---|---|---|
| 6 May 05:00 | **The push begins**: After six weeks of acclimatization, the teams head up through the Icefall. | Khumbu Icefall | `wp-timeline`, `wp-disaster` |
| 6 May 14:00 | **Fischer takes Kruse down**: A sick client and an exhausted leader, before the summit push has really begun. | Camp I | `wp-timeline`, `wp-disaster` |
| 8 May 13:00 | **Up the Lhotse Face to Camp III**: A long line of climbers heads up the ice face to Camp III. | Camp III | `wp-timeline` |
| 9 May 09:00 | **Chen Yu-Nan's fall**: A Taiwanese climber dies after a fall just outside his tent at Camp III. | Camp III | `wp-timeline`, `wp-disaster` |
| 9 May 15:00 | **Arrival at the South Col**: The teams reach Camp IV in a fierce gale, at the edge of the death zone. | Camp IV · South Col | `wp-timeline` |

### 2. Midnight departure

_The wind drops, and 33 climbers set out for the summit in the dark._

| When | Event | Where | Sources |
|---|---|---|---|
| 9 May 22:00 | **The wind drops**: Stars come out, and Hall and Fischer decide to go. | Camp IV · South Col | `wp-timeline`, `wp-disaster` |
| 9 May 23:30 | **Adventure Consultants set out**: Hall, his two guides, eight clients and five Sherpas leave Camp IV. | Camp IV · South Col | `wp-timeline`, `wp-disaster` |
| 10 May 00:00 | **Mountain Madness set out**: Fischer's team follows, and 33 climbers are soon on the route. | Camp IV · South Col | `wp-timeline`, `wp-disaster` |

### 3. Delays

_Unfixed ropes and crowding cost the climbers hours on the ridge._

| When | Event | Where | Sources |
|---|---|---|---|
| 10 May 03:00 | **Fischbeck turns back**: The first of Hall's clients decides the summit is not for him today. | Camp IV · South Col (reconstructed) | `wp-timeline` |
| 10 May 04:00 | **Lopsang and Pittman**: Fischer's sirdar spends early summit morning short-roping a client. | The Balcony (estimated) | `wp-timeline`, `wp-bios` |
| 10 May 05:30 | **No ropes at the Balcony**: The fixed lines are missing, and the climbers wait almost an hour. | The Balcony | `wp-timeline`, `wp-disaster` |
| 10 May 07:30 | **Weathers is told to wait**: Nearly blind, Weathers promises Hall he will stay put. | The Balcony | `wp-timeline`, `wp-bios` |
| 10 May 10:30 | **Waiting at the South Summit**: The fastest climbers wait on the South Summit while the clock runs. | South Summit | `wp-timeline` |
| 10 May 11:40 | **Three clients turn around**: Kasischke, Hutchison and Taske decide they cannot make it in time. | South Summit (estimated) | `wp-timeline`, `wp-disaster` |
| 10 May 11:45 | **Bottleneck at the Hillary Step**: Again no rope is fixed, and another hour slips away. | Hillary Step | `wp-timeline`, `wp-disaster` |

### 4. The summit and the turnaround time

_The first climbers reach the top at 1:07 p.m. Many are still climbing long after the 2 p.m. turnaround time._

| When | Event | Where | Sources |
|---|---|---|---|
| 10 May 13:07 | **First to the top**: Boukreev reaches the summit without bottled oxygen at 1:07 p.m. | Summit | `wp-timeline`, `wp-disaster` |
| 10 May 14:00 | **The turnaround time passes**: 2 p.m. was supposed to be absolute, but many climbers are still going up. | Summit | `wp-timeline`, `wp-disaster` |
| 10 May 14:45 | **Boukreev heads down**: Boukreev meets Fischer at the Hillary Step and descends ahead of the clients. | Hillary Step | `wp-timeline`, `wp-disaster` |
| 10 May 15:45 | **Fischer on the summit**: Fischer radios that all his clients have made it, and that he is very tired. | Summit | `wp-timeline`, `wp-disaster` |
| 10 May 16:00 | **Hansen reaches the top**: Two hours past the turnaround time, Hall helps Doug Hansen to the summit. | Summit | `wp-timeline`, `wp-disaster`, `wp-bios` |

### 5. The storm

_Cloud and snow close in as most of the climbers are still high on the mountain._

| When | Event | Where | Sources |
|---|---|---|---|
| 10 May 15:30 | **The weather turns**: Snow begins to fall, and by 4 p.m. cloud covers the summit. | South Summit | `wp-timeline`, `wp-disaster`, `ratcliffe-2011` |
| 10 May 17:30 | **A group forms at the Balcony**: Groom and Namba find Weathers still waiting, and Beidleman's clients join them. | The Balcony | `wp-timeline`, `wp-bios` |
| 10 May 18:00 | **The blizzard**: Visibility collapses, and the trail back to camp disappears. | Camp IV · South Col | `wp-timeline`, `wp-disaster` |

### 6. Lost on the South Col

_In the whiteout, a large group wanders the South Col within a few hundred metres of camp._

| When | Event | Where | Sources |
|---|---|---|---|
| 10 May 19:30 | **Lost on the South Col**: A few hundred metres from camp, the group huddles at the edge of the Kangshung Face. | Huddle on the South Col (reconstructed) | `wp-timeline`, `wp-disaster` |
| 11 May 00:00 | **A break in the clouds**: Stars appear, and the strongest walk to camp to raise the alarm. | Camp IV · South Col | `wp-timeline`, `wp-disaster` |

### 7. Boukreev's rescues

_Boukreev goes out alone into the storm and brings three climbers back._

| When | Event | Where | Sources |
|---|---|---|---|
| 11 May 02:00 | **Boukreev goes out alone**: Three trips into the storm bring Fox, Pittman and Madsen to safety. | Huddle on the South Col (reconstructed) | `wp-timeline`, `wp-disaster`, `wp-bios` |

### 8. The South Summit

_Hall stays with Hansen high on the ridge. Harris climbs back up to help them._

| When | Event | Where | Sources |
|---|---|---|---|
| 10 May 16:30 | **Hall stays with Hansen**: Hansen collapses above the South Summit and runs out of oxygen. | Hillary Step (estimated) | `wp-timeline`, `wp-disaster` |
| 10 May 17:30 | **Harris goes back up**: Carrying oxygen and water, Andy Harris climbs alone toward Hall and Hansen. | South Summit | `wp-disaster`, `wp-timeline` |
| 11 May 04:43 | **Hall is still alive**: At dawn Hall radios from the South Summit. Hansen is gone and Harris is missing. | South Summit | `wp-disaster`, `wp-timeline` |
| 11 May 09:30 | **The Sherpas try to reach Hall**: Ang Dorje climbs back up but is stopped about 240 m below the South Summit. | The Balcony (estimated) | `wp-timeline` |
| 11 May 18:20 | **Hall's last call**: Base Camp patches Hall through to his wife in New Zealand. | South Summit | `wp-disaster`, `wp-timeline` |

### 9. Fischer and Gau

_Fischer and Makalu Gau collapse below the Balcony. Sherpas bring Gau down._

| When | Event | Where | Sources |
|---|---|---|---|
| 10 May 18:00 | **Fischer can go no farther**: Lopsang short-ropes the delirious Fischer down until he can no longer walk. | Fischer and Gau (estimated) | `wp-timeline`, `wp-disaster`, `wp-bios` |
| 11 May 16:00 | **Gau is brought down**: Sherpas reach the two men. Gau can be helped down; Fischer cannot. | Fischer and Gau (estimated) | `wp-timeline`, `wp-disaster`, `wp-bios` |
| 11 May 19:05 | **Boukreev reaches Fischer**: Encouraged by Weathers' return, Boukreev climbs up to Fischer, but he is too late. | Fischer and Gau (estimated) | `wp-timeline`, `wp-disaster` |

### 10. The return of Beck Weathers

_Left for dead on the col, Weathers walks into camp._

| When | Event | Where | Sources |
|---|---|---|---|
| 11 May 07:00 | **Weathers and Namba are found**: Hutchison and Sherpas reach them and judge both to be beyond saving. | Huddle on the South Col (reconstructed) | `wp-timeline`, `wp-disaster`, `wp-bios` |
| 11 May 16:30 | **Weathers walks into camp**: Given up for dead, Weathers stumbles into Camp IV on his own. | Camp IV · South Col | `wp-timeline`, `wp-disaster`, `wp-bios` |

### 11. Descent and helicopter rescue

_Climbers from many teams help the survivors down, and a helicopter lands in the Western Cwm._

| When | Event | Where | Sources |
|---|---|---|---|
| 12 May 08:00 | **Weathers survives another night**: Abandoned again overnight, Weathers is helped down to Camp II. | Camp II | `wp-disaster`, `wp-timeline` |
| 13 May 08:00 | **The helicopter rescue**: A Nepali army pilot lands in the Western Cwm, higher than anyone had landed before. | Helicopter landing (estimated) | `wp-timeline`, `wp-disaster`, `wp-bios` |

### 12. Aftermath

_The deaths on the north side, the search for answers, and an enduring debate._

| When | Event | Where | Sources |
|---|---|---|---|
| 10 May 15:45 | **Deaths on the north side**: Three Indo-Tibetan Border Police climbers die on the Northeast Ridge in the same storm. | Indo-Tibetan Border Police climbers (estimated) | `wp-itbp`, `wp-disaster` |
| 23 May 12:00 | **The IMAX team summits**: Two weeks later, Viesturs finds his friend Hall near the South Summit. | South Summit | `wp-disaster`, `wp-timeline` |
| 1 Jan 12:00 | **An enduring debate**: Books, a bitter dispute, and hard questions about commercial climbing. | Base Camp | `wp-disaster`, `krakauer-1997`, `boukreev-1997`, `weathers-2000`, `gammelgaard-1999`, `kasischke-2014` |

## Where accounts differ

- **Ngawang Topche falls ill**: The timeline article calls him one of Hall's Sherpas. The disaster article lists him with Mountain Madness. (`wp-timeline`, `wp-disaster`)
- **The push begins**: The disaster article says Mountain Madness bypassed Camp I and went straight to Camp II. The timeline has both teams stopping at Camp I on the first night. (`wp-disaster`, `wp-timeline`)
- **The wind drops**: Responsibility for the unfixed ropes is unclear, partly because both expedition leaders died. (`wp-disaster`, `wp-timeline`)
- **Lopsang and Pittman**: Accounts disagree on how long Pittman was short-roped, from five or six hours to 45 minutes. Pittman later said the line was a loose belay rather than a short-rope. (`wp-timeline`, `wp-bios`)
- **Boukreev heads down**: Krakauer and others argued that a guide should stay with his clients and that climbing without oxygen made that harder. Boukreev and his co-author defended the decision, saying it was agreed with Fischer. (`wp-disaster`, `krakauer-1997`, `boukreev-1997`)
- **Boukreev goes out alone**: Accounts differ on whether Weathers was still with the group or had already wandered off. (`wp-timeline`, `wp-disaster`)
- **Deaths on the north side**: Krakauer suggests they reached about 8,700 m, short of the true summit, in poor visibility. (`wp-itbp`, `krakauer-1997`)
- **Camp altitudes:** sources give Camp I as 5,944, 6,065 or 6,100 m, Camp III as 7,315 m (1996) or 7,470 m (typical today), and Camp IV as 7,900 to 7,926 m. Camp positions also shift a little from season to season.
- **Hillary Step:** given as 8,760 m (disaster article) or 8,790 m (Everest article).
- **Turnaround time:** most sources say 2 p.m.; some say 1 p.m.
- **Ages:** the disaster article lists ages "as recorded in 1996". Two of them conflict with birth dates on the climbers' own pages (Gammelgaard and Lopsang; see below). Charlotte Fox turned 39 on summit day.
- **Death toll:** eight died on 10–11 May. The disaster article counts 12 deaths that spring, and another article counts 15 across the whole of 1996.

## To verify

- Helen Wilton: Nationality not stated in the sources consulted
- Lene Gammelgaard: Listed as 35 in the disaster article; her birth date (18 Dec 1961) makes her 34
- Lopsang Jangbu Sherpa: Listed as 23 in the disaster article; his Wikipedia birth date (5 May 1971) makes him 25
- Dr. Ingrid Hunt: The timeline names her only as 'Dr. Hunt'; full name and nationality to confirm
- Makalu Gau Ming-ho: Born 1949 (age 46 or 47); summit time 'about an hour after 2 p.m.' per his Wikipedia page, later per the disaster article
- Madan Khatri Chhetri: Rank given as Colonel (timeline); often cited as Lieutenant Colonel
- Guy Cotter: Nationality and his own 1996 expedition to confirm
- Krakauer's summit-day times, the exact turnaround points of Fischbeck and the three clients, and the Fischer/Gau position against *Into Thin Air* and *The Climb*.
- Whether to show climbing Sherpas whose movements on 10–11 May are not documented as roster entries only (current approach), or to research them further from the books.
- Base camp doctors and staff (for example, Adventure Consultants' doctor), who are not named in the sources consulted.

## Sources

- `wp-disaster`: *1996 Mount Everest disaster* — Wikipedia. <https://en.wikipedia.org/wiki/1996_Mount_Everest_disaster> _consulted_
- `wp-timeline`: *Timeline of the 1996 Mount Everest disaster* — Wikipedia. <https://en.wikipedia.org/wiki/Timeline_of_the_1996_Mount_Everest_disaster> _consulted_
- `wp-itbp`: *1996 Indo-Tibetan Border Police expedition to Mount Everest* — Wikipedia. <https://en.wikipedia.org/wiki/1996_Indo-Tibetan_Border_Police_expedition_to_Mount_Everest> _consulted_
- `wp-everest`: *Mount Everest (Southeast Ridge route)* — Wikipedia. <https://en.wikipedia.org/wiki/Mount_Everest> _consulted_
- `wp-places`: *Landmark articles: Everest base camps, Khumbu Icefall, Western Cwm, South Col, South Summit, Hillary Step, North Col, Three Steps, Geneva Spur* — Wikipedia. <https://en.wikipedia.org/wiki/South_Col> _consulted_
- `wp-bios`: *Biographies of individual climbers (linked from each person's entry)* — Wikipedia. <https://en.wikipedia.org/wiki/Rob_Hall> _consulted_
- `krakauer-1997`: Jon Krakauer, *Into Thin Air: A Personal Account of the Mount Everest Disaster* (1997) — Villard / Doubleday. _not yet consulted_
- `boukreev-1997`: Anatoli Boukreev and G. Weston DeWalt, *The Climb: Tragic Ambitions on Everest* (1997). _not yet consulted_
- `weathers-2000`: Beck Weathers, *Left for Dead: My Journey Home from Everest* (2000). _not yet consulted_
- `gammelgaard-1999`: Lene Gammelgaard, *Climbing High: A Woman's Account of Surviving the Everest Tragedy* (1999). _not yet consulted_
- `kasischke-2014`: Lou Kasischke, *After the Wind: 1996 Everest Tragedy, One Survivor's Story* (2014). _not yet consulted_
- `ratcliffe-2011`: Graham Ratcliffe, *A Day to Die For: 1996: Everest's Worst Disaster* (2011). _not yet consulted_
- `trueman-2015`: Mike Trueman, *The Storms: Adventure and Tragedy on Everest* (2015). _not yet consulted_
- `frontline-2008`: David Breashears (director), PBS Frontline, *Storm Over Everest* (2008). <https://www.pbs.org/wgbh/pages/frontline/everest/> _not yet consulted_
- `copernicus-dem`: *Copernicus GLO-30 Digital Elevation Model* — European Union / ESA (© DLR e.V. 2010–2014, © Airbus Defence and Space GmbH 2014–2018). <https://registry.opendata.aws/copernicus-dem/> _consulted_
