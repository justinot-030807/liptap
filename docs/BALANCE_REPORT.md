# Phase 5 balance report

The same manager policy ran 48 seeds per difficulty for three game years before and after the changes. Each run rotated through the four title-screen starters. The manager booked a showcase every other week unless a scheduled bracket match took priority, selected from five opponents close to its lead MC's overall rating, and took up to two drills per MC per week. It paid contracts, reserved three weeks of payroll and a studio allowance, and reinvested surplus in gear and studio space. The manager picked tactics from its MC's skills, beat fit, and the opponent's preceding round, and hit 75% of rhythm prompts by seeded roll.

Run from the project root in PowerShell.

```powershell
npx.cmd --yes tsx --tsconfig tsconfig.app.json scripts/simulate-season.ts 48
```

Bankruptcy means a negative balance at any weekly checkpoint, even if the label later recovers. Each quarterly checkpoint samples the balance as the new month begins. Win rates pool all player battles across seeds. First-title counts give the year of each career's first Isabuhay title. Tournament wins include repeat championships in different years.

## Results

- **Standard** finished Year 1 with zero bankruptcies across 48 seeds. First Isabuhay titles moved from 14 in Year 1, 28 in Year 2, and 6 in Year 3 to 0, 33, and 13. Year 3 median cash fell from ₱127.4M to ₱7.4M.
- **Chill** won 94.9% of battles with zero first-year bankruptcies. **Hardcore** won 76.8% with 23 first-year bankruptcies and 17 first Isabuhay titles by Year 3. Negative cash is recoverable through free bookings and other income.
- Venue ticket payouts now scale against the showcase purse. Difficulty changes starting cash, recurring upkeep, fame growth, and opponent scores. Isabuhay requires 975 label fame and 320 average entrant clout. Each league edition accepts one completed player run.

The baseline uses the pre-Phase 5 engine at `965e276`. The tuned run includes award payouts and the same manager policy.

## Before


48 careers per difficulty, seeds 1–48, 3 years each

### chill

Win rate 91.5% (3813/4167) · Y1 bankruptcy 0.0% · 3-year bankruptcy 0.0%
Tournament wins (Rookie / VisMin / Dos Por Dos / Bwelta / Isabuhay) 133 / 129 / 127 / 127 / 93 · First Isabuhay (Y1 / Y2 / Y3) 6 / 38 / 3

| Checkpoint | Median cash (₱) | Median fame |
| --- | ---: | ---: |
| Start | 20,000 | 15 |
| Y1 M3 | 24,799 | 115 |
| Y1 M6 | 137,601 | 340 |
| Y1 M9 | 885,391 | 615 |
| Y1 M12 | 2,788,444 | 770 |
| Y2 M3 | 8,673,575 | 926 |
| Y2 M6 | 17,024,562 | 1,263 |
| Y2 M9 | 27,393,074 | 1,611 |
| Y2 M12 | 40,156,455 | 2,283 |
| Y3 M3 | 65,325,121 | 2,485 |
| Y3 M6 | 85,956,007 | 2,825 |
| Y3 M9 | 111,901,337 | 3,198 |
| Y3 M12 | 126,286,036 | 3,873 |

### standard

Win rate 92.5% (3865/4180) · Y1 bankruptcy 0.0% · 3-year bankruptcy 0.0%
Tournament wins (Rookie / VisMin / Dos Por Dos / Bwelta / Isabuhay) 131 / 130 / 125 / 132 / 101 · First Isabuhay (Y1 / Y2 / Y3) 14 / 28 / 6

| Checkpoint | Median cash (₱) | Median fame |
| --- | ---: | ---: |
| Start | 12,000 | 5 |
| Y1 M3 | 19,420 | 103 |
| Y1 M6 | 136,864 | 323 |
| Y1 M9 | 658,483 | 596 |
| Y1 M12 | 3,097,953 | 806 |
| Y2 M3 | 12,804,386 | 979 |
| Y2 M6 | 21,218,069 | 1,303 |
| Y2 M9 | 31,861,358 | 1,655 |
| Y2 M12 | 45,018,642 | 2,335 |
| Y3 M3 | 69,335,102 | 2,536 |
| Y3 M6 | 88,008,079 | 2,887 |
| Y3 M9 | 112,633,005 | 3,262 |
| Y3 M12 | 127,370,732 | 3,945 |

### hardcore

Win rate 91.1% (3629/3982) · Y1 bankruptcy 10.4% · 3-year bankruptcy 10.4%
Tournament wins (Rookie / VisMin / Dos Por Dos / Bwelta / Isabuhay) 98 / 101 / 105 / 104 / 73 · First Isabuhay (Y1 / Y2 / Y3) 1 / 30 / 14

| Checkpoint | Median cash (₱) | Median fame |
| --- | ---: | ---: |
| Start | 7,000 | 0 |
| Y1 M3 | 1,657 | 59 |
| Y1 M6 | 4,600 | 118 |
| Y1 M9 | 150,310 | 209 |
| Y1 M12 | 444,544 | 297 |
| Y2 M3 | 1,434,732 | 435 |
| Y2 M6 | 2,506,120 | 752 |
| Y2 M9 | 7,985,122 | 1,083 |
| Y2 M12 | 18,437,488 | 1,673 |
| Y3 M3 | 41,948,055 | 1,875 |
| Y3 M6 | 59,934,330 | 2,226 |
| Y3 M9 | 87,094,253 | 2,582 |
| Y3 M12 | 100,770,636 | 3,254 |

## After

48 careers per difficulty, seeds 1–48, 3 years each

### chill

Win rate 94.9% (3957/4170) · Y1 bankruptcy 0.0% · 3-year bankruptcy 0.0%
Tournament wins (Rookie / VisMin / Dos Por Dos / Bwelta / Isabuhay) 137 / 132 / 139 / 138 / 83 · First Isabuhay (Y1 / Y2 / Y3) 0 / 42 / 3

| Checkpoint | Median cash (₱) | Median fame |
| --- | ---: | ---: |
| Start | 20,000 | 15 |
| Y1 M3 | 23,952 | 130 |
| Y1 M6 | 55,777 | 422 |
| Y1 M9 | 107,115 | 736 |
| Y1 M12 | 458,368 | 909 |
| Y2 M3 | 846,067 | 1,100 |
| Y2 M6 | 1,109,080 | 1,439 |
| Y2 M9 | 1,458,092 | 1,806 |
| Y2 M12 | 2,599,086 | 2,470 |
| Y3 M3 | 3,823,695 | 2,692 |
| Y3 M6 | 5,154,378 | 3,060 |
| Y3 M9 | 6,626,210 | 3,458 |
| Y3 M12 | 8,218,278 | 4,143 |

### standard

Win rate 91.1% (3783/4153) · Y1 bankruptcy 0.0% · 3-year bankruptcy 0.0%
Tournament wins (Rookie / VisMin / Dos Por Dos / Bwelta / Isabuhay) 132 / 124 / 129 / 126 / 73 · First Isabuhay (Y1 / Y2 / Y3) 0 / 33 / 13

| Checkpoint | Median cash (₱) | Median fame |
| --- | ---: | ---: |
| Start | 12,000 | 5 |
| Y1 M3 | 17,099 | 103 |
| Y1 M6 | 37,356 | 328 |
| Y1 M9 | 87,463 | 613 |
| Y1 M12 | 248,315 | 734 |
| Y2 M3 | 508,266 | 914 |
| Y2 M6 | 1,006,671 | 1,230 |
| Y2 M9 | 1,055,923 | 1,581 |
| Y2 M12 | 2,041,893 | 2,129 |
| Y3 M3 | 3,178,348 | 2,319 |
| Y3 M6 | 4,392,340 | 2,669 |
| Y3 M9 | 5,804,384 | 3,043 |
| Y3 M12 | 7,365,602 | 3,563 |

### hardcore

Win rate 76.8% (3028/3942) · Y1 bankruptcy 47.9% · 3-year bankruptcy 47.9%
Tournament wins (Rookie / VisMin / Dos Por Dos / Bwelta / Isabuhay) 88 / 79 / 90 / 80 / 21 · First Isabuhay (Y1 / Y2 / Y3) 0 / 4 / 13

| Checkpoint | Median cash (₱) | Median fame |
| --- | ---: | ---: |
| Start | 4,500 | 0 |
| Y1 M3 | 600 | 40 |
| Y1 M6 | 2,067 | 81 |
| Y1 M9 | 5,183 | 126 |
| Y1 M12 | 24,363 | 190 |
| Y2 M3 | 33,028 | 289 |
| Y2 M6 | 90,342 | 550 |
| Y2 M9 | 217,296 | 838 |
| Y2 M12 | 620,855 | 1,005 |
| Y3 M3 | 1,008,736 | 1,157 |
| Y3 M6 | 1,388,915 | 1,469 |
| Y3 M9 | 1,668,285 | 1,797 |
| Y3 M12 | 2,794,415 | 2,001 |
