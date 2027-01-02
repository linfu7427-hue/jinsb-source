// 锁屏时钟 · 字体 · Clockline 0.3.2-zh1 - skoobertsigma · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO.apply(null,arguments);var m={"face": {"保留 iOS 字体": "Keep iOS font"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// Clockline for JinSB. Only the primary, full-size Lock Screen time is styled.
(() => {
  "use strict";
  const TIME = "CSProminentTimeView";
  const CONTROLLER = "CSProminentDisplayViewController";
  const DISPLAY = "CSProminentDisplayView";
  const ACTIVITY = "ActivityUIServices.ActivityListItemHostViewController";
  const SUBTITLE = cls("CSProminentSubtitleTimeView");
  // Generated from the editable outlines in source/ by tools/build.py.
  const designs = /* outlines */{"Autograph":{"stroke":0,"glyphs":{"0":"M 77 7 C 107 11 93 62 76 92 C 55 129 19 149 11 121 C 0 86 44 4 77 7 Z M 78 12 C 59 8 35 53 29 87 C 24 112 28 134 45 120 C 74 96 102 19 78 12 Z","1":"M 9 56 C 29 55 56 26 71 12 Q 80 4 86 10 C 93 17 82 31 77 40 C 54 77 28 124 31 129 C 34 134 58 115 74 96 C 56 130 10 154 14 122 C 17 100 51 50 65 32 C 47 47 13 76 9 56 Z","2":"M 22 59 C 2 28 86 -17 94 23 C 102 63 30 86 13 123 C 40 97 66 133 98 105 C 79 153 40 122 18 131 C 7 135 3 143 4 130 C 6 111 50 79 66 49 C 86 12 70 4 46 24 C 30 38 29 53 39 48 Q 27 64 22 59 Z","3":"M 16 41 C 36 3 91 -4 93 23 C 95 43 74 58 49 65 C 98 53 94 104 47 129 C 23 142 3 133 6 115 C 10 94 32 90 40 93 C 17 100 6 127 25 129 C 49 132 87 57 42 71 C 24 80 18 77 24 70 C 31 63 49 66 65 39 C 86 5 43 17 16 41 Z","4":"M 57 5 C 76 10 42 29 22 65 C 12 83 31 79 51 72 C 65 45 78 23 88 23 C 103 23 81 48 69 67 C 78 64 89 60 96 54 C 92 65 75 71 65 75 C 51 103 36 130 50 134 C 5 143 41 92 47 80 C 26 89 -4 97 5 72 C 15 47 54 16 57 5 Z","5":"M 23 21 C 46 -2 75 18 99 2 C 93 24 72 28 44 24 L 19 69 C 48 46 85 46 87 73 C 90 102 45 146 17 133 C -1 124 7 98 37 93 C 17 105 8 133 28 129 C 54 124 95 37 29 68 Q 21 72 14 80 Q 6 81 12 68 L 34 23 Q 28 22 23 21 Z","6":"M 94 34 C 84 63 72 43 84 35 C 102 9 78 3 60 28 C 42 52 33 78 30 89 C 51 53 96 51 78 94 C 65 126 25 151 12 124 C -4 89 53 2 82 6 Q 102 8 94 34 Z M 30 129 C 46 135 76 70 58 72 C 41 74 13 123 30 129 Z","7":"M 6 42 C 24 -12 71 26 96 6 Q 101 13 94 23 C 68 55 28 118 36 136 C -3 135 24 91 84 25 C 55 37 27 15 6 42 Z","8":"M 39 69 C 2 25 76 -12 92 19 C 101 35 79 53 56 65 C 82 92 75 119 44 132 C 9 147 -20 110 39 69 Z M 52 62 C 86 41 97 10 75 14 C 55 18 32 41 52 62 Z M 43 73 C 6 101 -2 141 33 127 C 60 116 62 96 43 73 Z","9":"M 66 63 C 40 106 5 105 11 72 C 19 33 67 -10 86 15 C 111 47 43 148 13 135 C -2 129 10 112 21 109 C 6 125 17 146 40 113 C 51 98 61 78 66 63 Z M 76 15 C 58 11 11 93 37 85 C 56 79 96 20 76 15 Z",":":"M 23 42 C 35 45 16 69 10 60 C 6 54 17 41 23 42 Z M 15 78 C 27 81 8 105 2 96 C -2 90 9 77 15 78 Z"},"pen":{"0":"M 1 94 C 21 74 43 7 71 3 C 116 -3 85 91 50 124 C 16 156 4 95 26 66 M 34 133 C 48 148 74 128 99 103","1":"M 1 94 C 27 68 64 15 77 5 C 95 -8 96 19 76 54 C 63 78 4 163 70 127 Q 81 121 99 103","2":"M 1 94 C 19 76 48 2 81 5 C 115 8 95 56 50 91 C 18 116 11 122 8 132 M 22 125 Q 63 139 99 103","3":"M 1 94 C 20 75 69 56 85 31 C 109 -7 38 10 27 33 M 27 73 C 95 44 106 87 68 122 C 37 149 2 136 11 114 M 28 132 Q 54 153 99 103","4":"M 1 94 C 23 75 69 85 94 64 M 77 38 C 109 -11 93 45 67 83 C 37 127 37 165 99 103","5":"M 1 94 C 41 54 47 17 40 14 C 35 11 34 36 68 31 Q 87 29 94 16 M 11 108 C 1 160 86 117 92 81 C 97 46 62 42 36 59 M 25 134 Q 52 154 99 103","6":"M 1 94 C 28 65 45 6 78 3 C 116 -1 86 70 83 38 M 43 81 C 67 48 96 65 81 100 C 62 143 10 154 15 112 M 28 134 Q 60 144 99 103","7":"M 1 94 C 25 70 74 53 87 63 M 21 35 C 43 21 83 52 96 15 C 90 39 0 161 58 134 Q 78 124 99 103","8":"M 1 94 C 24 71 78 58 89 33 C 107 -8 47 -3 24 35 C 7 68 84 86 44 125 C 17 151 2 121 13 103 M 26 134 Q 57 145 99 103","9":"M 1 94 C 39 56 47 11 73 4 C 114 -6 93 69 70 100 C 50 126 9 154 9 125 M 27 132 Q 53 149 99 103",":":"M 1 94 C 12 83 23 72 18 83 C 4 113 -6 136 27 103"},"weight":2,"bridge":"M -8 103 L 1 94","sweep":"M 348 103 C 289 162 121 121 32 147 C -19 162 68 157 136 148 C 205 139 258 140 308 155"},"Nocturne":{"stroke":0,"glyphs":{"0":"M 58 1 Q 69 17 97 23 Q 91 34 91 54 L 91 87 C 91 124 76 134 42 159 Q 31 143 3 137 Q 9 126 9 106 L 9 73 C 9 36 24 26 58 1 Z M 40 20 C 33 28 34 44 34 68 L 34 124 Q 54 128 60 140 C 67 132 66 116 66 92 L 66 36 Q 46 32 40 20 Z M 74 35 L 79 36 L 74 116 Z M 26 125 L 21 124 L 26 44 Z","1":"M 3 55 Q 10 40 32 27 Q 54 11 59 1 Q 64 12 81 17 Q 66 26 66 52 L 66 125 Q 80 136 97 120 Q 79 147 58 159 Q 37 140 8 154 Q 19 139 41 130 L 41 33 Q 35 45 3 55 Z M 49 39 L 54 32 L 49 127 Z","2":"M 4 58 Q 10 20 53 1 Q 64 19 96 21 L 94 49 C 92 84 42 94 19 129 Q 37 105 60 121 Q 80 134 97 106 Q 96 140 65 159 Q 35 130 4 158 C 6 96 68 88 68 49 L 68 36 Q 52 34 36 20 Q 20 28 4 58 Z M 76 35 L 82 36 Q 82 55 68 65 Q 77 54 76 35 Z M 34 128 C 53 121 61 145 82 128 C 65 150 51 129 34 128 Z","3":"M 4 54 Q 10 16 51 1 Q 61 14 94 23 Q 91 57 59 72 Q 80 67 97 93 Q 90 102 89 116 Q 88 135 43 159 Q 26 140 3 141 Q 8 118 30 104 Q 22 124 52 133 C 72 139 71 69 20 89 Q 32 75 45 70 Q 67 61 67 37 Q 44 32 34 18 Q 20 28 4 54 Z M 74 35 L 80 37 Q 77 52 66 58 Q 74 48 74 35 Z M 65 83 Q 86 92 76 118 Q 76 94 65 83 Z","4":"M 65 1 Q 76 17 93 21 Q 77 33 77 65 L 77 90 Q 89 89 98 77 Q 95 105 77 111 L 77 122 Q 77 139 90 141 Q 72 148 63 159 Q 58 149 41 143 Q 52 137 52 115 Q 20 112 2 124 Q 7 70 65 1 Z M 51 27 Q 24 65 18 97 Q 29 88 52 90 L 52 45 Q 52 35 51 27 Z M 60 30 L 65 24 L 60 93 Z","5":"M 6 87 Q 16 49 14 26 Q 31 16 41 1 Q 77 21 98 1 Q 85 50 19 29 Q 19 52 17 68 Q 45 63 57 48 Q 74 69 97 72 Q 90 80 90 105 Q 90 134 42 159 Q 28 142 2 139 Q 11 115 34 103 Q 18 129 57 138 Q 65 124 65 116 L 65 87 Q 44 81 37 70 Q 19 74 6 87 Z M 33 18 Q 63 27 84 14 Q 69 33 33 18 Z M 73 86 L 78 87 L 73 118 Z","6":"M 97 1 Q 32 21 34 77 Q 46 69 57 52 Q 69 69 97 73 Q 91 84 91 104 Q 91 130 42 159 Q 31 143 3 137 Q 9 126 9 106 L 9 77 C 9 33 47 5 97 1 Z M 45 72 L 34 83 L 34 124 Q 54 128 60 140 C 67 129 66 112 66 86 Q 53 83 45 72 Z M 74 86 L 79 87 L 74 119 Z M 26 125 L 21 124 L 26 59 Z","7":"M 3 55 Q 7 24 33 1 Q 61 19 97 1 C 99 32 81 42 69 71 Q 83 73 92 60 Q 92 82 65 88 Q 55 124 74 136 Q 54 144 40 159 Q 28 134 45 88 Q 23 85 13 101 Q 16 76 51 71 Q 69 44 78 23 Q 64 43 28 22 Q 17 26 3 55 Z M 30 15 Q 55 25 84 13 Q 62 31 30 15 Z M 46 136 Q 40 123 55 93 Q 46 120 51 133 Z","8":"M 56 1 Q 66 16 95 22 Q 91 50 64 69 Q 91 89 97 90 Q 90 104 90 117 Q 90 129 42 159 Q 31 143 3 137 Q 9 96 36 84 Q 13 68 5 68 Q 11 50 11 40 Q 12 24 56 1 Z M 38 19 Q 30 26 30 48 Q 40 55 59 66 Q 70 57 70 36 Q 49 31 38 19 Z M 41 87 Q 30 95 30 123 Q 52 128 62 141 Q 70 132 70 103 Z M 24 68 L 28 63 L 78 95 Z","9":"M 3 159 Q 68 139 66 83 Q 54 91 43 108 Q 31 91 3 87 Q 9 76 9 56 Q 9 30 58 1 Q 69 17 97 23 Q 91 34 91 54 L 91 83 C 91 127 53 155 3 159 Z M 55 88 L 66 77 L 66 36 Q 46 32 40 20 C 33 31 34 48 34 74 Q 47 77 55 88 Z M 26 74 L 21 73 L 26 41 Z M 74 35 L 79 36 L 74 101 Z",":":"M 14 30 Q 16 47 27 51 Q 16 55 14 72 Q 12 55 1 51 Q 12 47 14 30 Z M 14 88 Q 16 105 27 109 Q 16 113 14 130 Q 12 113 1 109 Q 12 105 14 88 Z M 14 43 L 17 51 L 14 59 L 11 51 Z M 14 101 L 17 109 L 14 117 L 11 109 Z"}},"Bloom":{"stroke":0,"glyphs":{"0":"M 54 0 C 92 0 98 40 90 69 C 83 95 100 98 95 126 C 91 146 72 160 45 160 C 8 160 0 127 6 105 C 17 67 0 72 6 41 C 10 15 26 0 54 0 Z M 60 19 C 44 19 33 53 37 76 C 41 95 51 103 43 128 C 34 154 67 142 65 107 C 62 73 46 68 62 38 Q 71 19 60 19 Z M 16 47 Q 19 18 43 12 Q 30 21 28 36 Q 25 49 16 47 Z M 84 112 Q 83 141 58 148 Q 72 138 73 123 Q 74 111 84 112 Z","1":"M 84 0 C 70 25 84 40 63 77 C 42 115 74 135 96 119 C 98 144 87 160 67 160 C 44 160 25 141 4 157 C 3 133 24 128 33 112 C 47 87 25 75 47 41 C 34 56 18 66 3 58 C 18 47 11 24 33 17 C 51 11 69 17 84 0 Z M 22 47 Q 24 22 59 23 Q 44 25 38 38 Q 31 50 22 47 Z M 48 132 Q 69 145 85 132 Q 80 149 65 148 Q 54 146 48 132 Z","2":"M 6 47 C 6 19 28 0 56 0 C 88 0 98 17 96 39 C 93 76 34 82 30 126 C 51 98 80 145 94 103 C 100 127 93 160 72 160 C 46 160 35 136 5 158 C 0 120 12 102 31 85 C 57 62 66 29 53 23 C 38 16 32 39 40 51 C 54 75 6 89 6 47 Z M 14 46 Q 13 20 44 12 Q 28 23 26 36 Q 25 49 14 46 Z M 53 134 Q 75 145 86 128 Q 82 151 66 146 Q 55 142 53 134 Z","3":"M 4 40 C 4 18 25 0 53 0 C 83 0 98 16 94 41 C 91 62 72 68 58 73 C 79 74 98 86 96 113 C 94 143 72 160 43 160 C 16 160 4 145 4 127 C 4 102 39 101 36 121 C 30 153 61 145 60 116 C 59 84 20 100 20 81 C 20 67 55 73 59 41 C 62 16 37 14 39 38 C 42 68 4 66 4 40 Z M 15 36 Q 18 14 45 11 Q 30 16 26 30 Q 23 42 15 36 Z M 84 111 Q 83 141 58 149 Q 71 139 73 123 Q 74 110 84 111 Z","4":"M 50 0 C 69 0 70 20 59 33 C 49 46 22 54 21 86 C 27 80 37 83 45 88 C 50 60 71 45 86 28 C 70 69 96 77 80 100 Q 92 100 97 89 Q 99 114 76 115 C 68 138 85 144 92 152 C 69 148 63 160 43 160 C 27 160 29 151 36 141 C 43 132 42 119 42 107 Q 22 98 5 112 C 0 84 8 62 18 40 C 25 24 30 0 50 0 Z M 30 47 Q 39 13 54 13 Q 60 20 48 29 Q 36 36 30 47 Z M 62 114 Q 61 131 66 139 Q 58 150 48 146 Q 59 134 62 114 Z","5":"M 12 2 C 37 14 61 13 94 0 C 95 40 67 52 31 30 Q 30 56 17 76 C 34 58 57 53 73 60 C 90 67 99 86 95 114 C 91 143 70 160 42 160 C 16 160 4 145 4 127 C 4 102 40 101 36 122 C 30 153 61 145 60 114 C 59 83 29 73 4 100 C 3 78 19 49 12 2 Z M 37 20 Q 65 24 85 11 Q 80 29 63 29 Q 51 29 37 20 Z M 84 111 Q 83 141 58 149 Q 71 139 73 123 Q 74 110 84 111 Z","6":"M 93 26 C 93 47 62 54 62 31 C 62 1 31 26 37 76 C 49 48 96 54 96 98 C 96 135 80 160 46 160 C 15 160 0 137 6 103 C 12 72 0 66 6 42 C 12 15 32 0 58 0 Q 93 0 93 26 Z M 40 102 C 41 121 49 148 58 138 C 70 124 57 65 44 83 Q 39 90 40 102 Z M 16 47 Q 19 18 43 12 Q 30 21 28 36 Q 25 49 16 47 Z M 84 111 Q 83 141 58 149 Q 71 139 73 123 Q 74 110 84 111 Z","7":"M 3 55 C 2 19 14 0 35 0 C 57 0 71 25 95 3 C 97 53 66 63 64 88 C 62 109 76 117 72 139 C 69 153 59 160 43 160 C 24 160 14 146 19 126 C 29 85 72 63 76 31 C 56 53 25 18 3 55 Z M 17 26 Q 20 2 58 15 Q 41 14 31 22 Q 20 32 17 26 Z M 32 128 Q 36 111 52 96 Q 39 118 42 130 Q 43 140 33 142 Q 29 139 32 128 Z","8":"M 52 0 C 81 0 96 16 94 38 C 92 56 78 68 64 72 C 86 80 96 92 96 115 C 96 142 76 160 46 160 C 18 160 4 144 4 122 C 4 101 16 88 35 82 C 15 75 6 61 6 42 C 6 16 24 0 52 0 Z M 56 64 C 68 43 63 14 49 18 C 34 22 38 50 56 64 Z M 44 92 C 30 115 36 147 51 142 C 68 137 60 106 44 92 Z M 16 47 Q 19 18 43 12 Q 30 21 28 36 Q 25 49 16 47 Z M 84 112 Q 83 141 58 148 Q 72 138 73 123 Q 74 111 84 112 Z","9":"M 7 134 C 7 113 38 106 38 129 C 38 159 69 134 63 84 C 51 112 4 106 4 62 C 4 25 20 0 54 0 C 85 0 100 23 94 57 C 88 88 100 94 94 118 C 88 145 68 160 42 160 Q 7 160 7 134 Z M 60 58 C 59 39 51 12 42 22 C 30 36 43 95 56 77 Q 61 70 60 58 Z M 84 113 Q 81 142 57 148 Q 70 139 72 124 Q 75 111 84 113 Z M 16 49 Q 17 19 42 11 Q 29 21 27 37 Q 26 50 16 49 Z",":":"M 15 32 C 9 46 2 44 2 56 C 2 65 7 70 14 70 C 28 70 28 50 15 32 Z M 13 128 C 19 114 26 116 26 104 C 26 95 21 90 14 90 C 0 90 0 110 13 128 Z"}},"Helix":{"stroke":0,"glyphs":{"0":"M 22 148 C 8 136 3 110 3 82 C 3 33 19 0 49 0 C 62 0 69 9 72 34 C 64 20 47 23 35 38 C 11 68 27 114 22 148 Z M 28 108 C 17 61 36 32 56 30 C 36 42 44 80 28 108 Z M 78 12 C 92 24 97 50 97 78 C 97 127 81 160 51 160 C 38 160 31 151 28 126 C 36 140 53 137 65 122 C 89 92 73 46 78 12 Z M 72 52 C 83 99 64 128 44 130 C 64 118 56 80 72 52 Z","1":"M 6 50 C 32 24 31 0 61 0 C 77 0 85 21 81 47 C 74 24 56 21 43 39 Q 25 56 6 50 Z M 59 33 C 80 30 84 69 72 99 C 65 117 54 137 71 160 C 46 158 35 137 39 111 C 44 83 73 54 59 33 Z M 53 35 C 67 67 13 107 40 146 C 3 116 50 67 44 44 Z M 69 120 Q 73 139 96 136 Q 82 160 70 151 Q 63 140 69 120 Z","2":"M 7 58 C 3 26 20 0 51 0 C 91 0 100 38 90 64 C 92 24 47 15 28 42 Q 18 56 7 58 Z M 13 61 C 27 58 31 28 59 32 Q 45 37 39 54 Q 32 71 13 61 Z M 5 141 C 10 98 84 90 68 35 C 100 50 83 89 53 104 Q 20 121 5 141 Z M 11 117 C 23 88 64 72 62 45 C 69 84 27 96 11 117 Z M 4 152 Q 11 130 44 115 C 35 137 81 146 96 115 Q 93 160 66 160 C 45 160 27 135 4 152 Z M 51 111 Q 71 123 90 113 Q 67 142 51 111 Z","3":"M 5 50 C 9 16 26 0 54 0 C 83 0 98 27 88 53 C 83 21 47 19 27 37 Q 16 48 5 50 Z M 10 55 C 29 52 34 29 59 32 C 38 37 47 69 10 55 Z M 67 33 C 102 56 62 88 25 82 Q 32 68 51 61 Q 73 51 67 33 Z M 60 83 C 96 72 100 107 93 129 C 87 147 63 160 39 160 C 76 145 85 105 60 83 Z M 29 88 Q 42 92 53 85 Q 81 100 59 128 C 62 108 46 95 29 88 Z M 4 111 C 36 111 29 156 64 132 C 41 160 7 160 4 111 Z","4":"M 3 111 C 2 69 32 3 73 0 C 42 14 42 78 3 111 Z M 16 104 C 43 79 46 31 67 13 C 57 48 62 78 16 104 Z M 84 4 C 98 19 78 53 79 87 Q 72 95 54 91 C 59 62 75 17 84 4 Z M 5 121 C 39 77 62 116 96 82 C 80 138 34 108 5 121 Z M 8 128 Q 32 120 61 123 Q 40 143 8 128 Z M 59 130 Q 70 126 78 117 Q 75 140 91 159 C 69 160 49 160 59 130 Z","5":"M 6 75 Q 9 0 39 0 C 62 0 76 17 96 1 Q 92 39 57 27 Q 14 12 6 75 Z M 38 29 Q 64 39 81 33 Q 65 52 38 29 Z M 12 75 Q 18 38 36 32 Q 29 46 31 61 Z M 6 90 C 30 50 94 40 96 101 C 98 133 76 155 41 160 C 85 137 79 81 44 80 Q 26 79 6 90 Z M 25 90 C 47 76 76 93 63 121 Q 60 94 25 90 Z M 4 111 C 36 111 29 156 64 132 C 41 160 7 160 4 111 Z","6":"M 30 156 C 9 148 3 117 3 88 C 3 35 26 0 62 0 Q 90 0 96 31 C 63 0 17 41 22 100 Q 23 136 30 156 Z M 28 68 Q 47 11 85 34 Q 55 35 28 68 Z M 27 110 C 27 41 96 42 97 102 C 97 134 80 160 53 160 Q 30 160 30 127 C 53 153 80 116 63 90 Q 47 70 27 110 Z M 68 80 Q 100 98 68 143 C 75 130 85 108 68 80 Z","7":"M 3 54 Q 6 0 38 0 C 58 0 71 18 96 1 C 94 39 64 33 38 27 Q 14 21 3 54 Z M 13 52 Q 20 23 62 38 Q 34 36 13 52 Z M 26 160 C 3 102 64 86 66 36 Q 85 36 94 23 C 92 73 40 86 26 160 Z M 34 158 C 41 116 78 88 88 61 C 96 108 54 134 34 158 Z","8":"M 7 43 C 6 15 27 0 50 0 C 79 0 96 22 90 47 C 74 16 27 16 7 43 Z M 11 46 Q 28 24 57 30 C 18 38 29 60 58 74 C 96 92 98 107 94 116 Q 85 105 53 95 C 30 87 11 70 11 46 Z M 65 32 Q 100 46 70 76 L 54 67 Q 74 52 65 32 Z M 49 62 Q 43 52 60 38 Q 62 50 49 62 Z M 28 86 Q 38 94 48 99 Q 26 116 39 130 Q 5 116 28 86 Z M 8 114 C 23 144 74 144 92 121 C 94 145 73 160 47 160 C 18 160 0 138 8 113 Z M 44 126 Q 39 116 55 103 Q 56 117 44 126 Z","9":"M 70 4 C 91 12 97 43 97 72 C 97 125 74 160 38 160 Q 10 160 4 129 C 37 160 83 119 78 60 Q 77 24 70 4 Z M 72 92 Q 53 149 15 126 Q 45 125 72 92 Z M 73 50 C 73 119 4 118 3 58 C 3 26 20 0 47 0 Q 70 0 70 33 C 47 7 20 44 37 70 Q 53 90 73 50 Z M 32 80 Q 0 62 32 17 C 25 30 15 52 32 80 Z",":":"M 2 69 C 0 52 7 35 25 32 Q 11 42 13 56 Q 13 66 2 69 Z M 8 72 Q 16 65 17 54 Q 17 44 26 40 Q 28 68 8 72 Z M 2 120 C 0 103 7 86 25 83 Q 11 93 13 107 Q 13 117 2 120 Z M 8 123 Q 16 116 17 105 Q 17 95 26 91 Q 28 119 8 123 Z"}},"Silk":{"stroke":0,"glyphs":{"0":"M 61 1 C 89 1 98 31 95 68 C 91 116 68 159 39 159 C 12 159 2 129 5 92 C 9 44 31 1 61 1 Z M 61 5 C 43 5 34 40 29 83 C 24 127 25 155 39 155 C 56 155 65 120 71 77 C 77 33 77 5 61 5 Z","1":"M 69 2 L 76 2 C 67 33 60 78 54 123 C 51 145 56 151 95 154 L 94 158 L 5 158 L 6 154 C 23 152 28 144 31 125 C 35 95 41 60 47 33 C 33 47 20 56 12 54 C 7 53 4 49 5 44 C 6 38 11 35 18 35 C 39 35 55 15 69 2 Z","2":"M 4 158 C 6 133 17 115 39 95 C 60 76 73 59 74 33 C 75 15 69 5 56 5 C 40 5 26 17 25 28 C 24 40 39 41 38 54 C 37 63 30 68 22 67 C 12 66 7 56 8 44 C 10 20 32 1 58 1 C 84 1 98 14 96 38 C 94 70 65 84 43 100 C 29 110 19 120 14 133 C 36 109 61 139 77 136 C 86 135 91 126 92 114 L 96 114 C 95 145 84 158 67 158 C 49 158 34 136 20 139 C 12 140 9 150 8 158 Z","3":"M 10 39 C 12 16 32 1 57 1 C 83 1 97 13 95 35 C 94 54 77 68 56 74 C 81 75 96 89 93 114 C 90 142 67 159 38 159 C 16 159 3 147 4 130 C 5 118 12 111 21 111 C 30 111 36 117 35 126 C 34 135 24 139 24 145 C 24 151 30 155 39 155 C 61 155 68 132 69 110 C 70 87 63 78 49 78 C 40 78 34 87 26 86 C 21 85 20 79 24 76 C 29 72 40 74 48 72 C 64 68 71 49 72 29 C 73 14 69 5 56 5 C 43 5 31 12 31 21 C 31 27 40 31 39 40 C 38 49 32 54 24 54 C 15 54 9 48 10 39 Z","4":"M 72 2 L 85 2 C 76 35 67 75 64 104 C 79 103 83 94 81 85 C 80 80 82 76 87 76 C 92 76 96 80 96 87 C 96 99 84 109 63 111 C 59 135 60 151 76 154 L 75 158 L 23 158 L 24 154 C 35 151 38 139 41 110 C 28 108 15 103 4 109 L 4 102 C 15 66 42 23 72 2 Z M 62 17 C 41 38 18 73 13 93 C 23 91 32 97 43 100 C 46 72 53 39 62 17 Z","5":"M 20 2 C 44 12 69 11 92 1 L 95 4 C 83 30 58 36 22 23 L 15 76 C 25 62 39 54 57 54 C 83 54 98 72 95 101 C 91 135 66 159 37 159 C 16 159 2 147 4 129 C 5 118 12 111 21 111 C 30 111 36 118 35 126 C 34 134 24 139 24 145 C 24 151 29 155 38 155 C 57 155 68 129 71 100 C 74 73 67 61 52 61 C 37 61 21 73 13 91 L 8 90 Z","6":"M 93 24 C 90 8 76 1 61 1 C 31 1 8 42 5 92 C 2 136 15 159 43 159 C 72 159 93 132 95 97 C 97 74 86 58 66 58 C 49 58 36 70 29 87 C 34 38 47 5 62 5 C 72 5 78 13 71 22 C 62 32 66 45 78 45 C 90 45 96 35 93 24 Z M 62 64 C 47 64 30 92 29 116 C 28 141 32 155 43 155 C 62 155 70 121 72 95 C 74 73 71 64 62 64 Z","7":"M 4 43 C 8 14 19 1 36 1 C 54 1 69 18 83 13 C 88 11 91 7 92 2 L 96 3 C 94 24 76 44 63 72 C 52 96 51 117 50 136 C 50 153 43 159 34 159 C 23 159 18 151 20 137 C 24 107 46 84 62 62 C 76 43 83 31 86 21 C 66 43 42 21 25 23 C 16 24 11 33 8 44 Z","8":"M 38 76 C 21 65 11 54 13 37 C 15 15 34 1 58 1 C 80 1 96 14 95 32 C 94 49 83 61 65 69 C 85 82 94 95 91 114 C 88 140 65 159 39 159 C 15 159 1 145 4 123 C 6 103 19 87 38 76 Z M 61 66 C 72 58 80 41 80 25 C 80 13 71 5 58 5 C 44 5 33 13 32 27 C 31 39 40 51 61 66 Z M 42 79 C 29 89 21 107 20 125 C 19 144 27 155 42 155 C 60 155 72 141 73 127 C 74 110 63 97 42 79 Z","9":"M 7 136 C 10 152 24 159 39 159 C 69 159 92 118 95 68 C 98 24 85 1 57 1 C 28 1 7 28 5 63 C 3 86 14 102 34 102 C 51 102 64 90 71 73 C 66 122 53 155 38 155 C 28 155 22 147 29 138 C 38 128 34 115 22 115 C 10 115 4 125 7 136 Z M 38 96 C 53 96 70 68 71 44 C 72 19 68 5 57 5 C 38 5 30 39 28 65 C 26 87 29 96 38 96 Z",":":"M 19 32 C 20 43 25 47 25 56 C 25 64 19 69 12 68 C 6 67 3 61 3 54 C 3 46 14 41 19 32 Z M 19 91 C 20 102 25 106 25 115 C 25 123 19 128 12 127 C 6 126 3 120 3 113 C 3 105 14 100 19 91 Z"}},"Orbit":{"stroke":10,"glyphs":{"0":"M 87 37 C 90 48 90 62 89 80 C 85 127 72 154 46 154 C 19 154 7 128 11 80 C 15 33 28 6 54 6 Q 56 6 58 6 M 76 16 L 76.4 16.4","1":"M 10 55 Q 48 42 60 8 Q 61 5 64 6 L 60 55 M 58.5 75 L 58.5 75.5 M 57 96 L 55 123 Q 52 154 90 154 M 55 123 Q 52 154 15 154","2":"M 10 46 C 14 20 29 6 53 6 C 77 6 93 23 89 47 C 83 82 30 89 12 141 Q 8 154 21 154 L 59 154 Q 70 154 76 150 M 90 135 L 90 134.5","3":"M 12 28 Q 24 6 53 6 C 72 6 85 15 87 30 M 85 49 L 84.8 49.5 M 71 64 Q 59 72 37 76 C 68 72 91 88 89 114 C 87 138 69 154 44 154 Q 20 154 10 133","4":"M 53 6 Q 45 47 14 85 Q 4 98 21 98 L 90 98 M 73 32 L 73 32.5 M 71 53 L 63 154","5":"M 90 6 L 89.5 6 M 69 6 L 32 6 Q 20 6 19 17 L 14 70 C 48 48 93 62 89 107 C 87 135 67 154 44 154 Q 21 154 10 132","6":"M 80 6 L 79.5 6.1 M 60 12 C 31 26 14 54 11 94 C 8 134 24 154 48 154 C 71 154 88 134 89 108 C 90 80 74 65 52 65 C 31 65 15 81 11 101","7":"M 10 24 Q 15 6 36 6 L 80 6 Q 97 6 84 21 C 52 59 35 94 32 134 M 31 153.5 L 31 154","8":"M 89 114 C 89 137 71 154 47 154 C 26 154 11 140 11 121 C 11 101 26 88 49 76 C 71 65 85 53 85 35 C 85 17 71 6 53 6 C 34 6 19 20 19 39 C 19 60 40 68 65 82 M 81 95 L 81.3 95.4","9":"M 20 154 L 20.5 153.9 M 40 148 C 69 134 86 106 89 66 C 92 26 76 6 52 6 C 29 6 12 26 11 52 C 10 80 26 95 48 95 C 69 95 85 79 89 59",":":"M 16 46 L 16 46.5 M 12 113.5 L 12 114"}},"Slipstream":{"stroke":0,"glyphs":{"0":"M 66 0 C 93 0 100 20 94 57 L 88 94 C 81 137 64 160 34 160 C 5 160 0 138 6 101 L 10 80 Q 16 70 31 58 Q 22 61 12 68 C 21 23 37 0 66 0 Z M 65 16 C 52 16 45 29 39 58 L 28 113 C 24 135 26 144 36 144 C 49 144 56 131 62 102 L 73 47 C 77 25 75 16 65 16 Z","1":"M 86 0 Q 98 0 95 12 L 62 132 Q 59 145 82 138 Q 78 160 55 160 L 3 160 Q 9 145 26 141 Q 35 139 38 128 L 62 30 Q 46 50 17 54 Q 20 45 27 38 L 47 27 L 30 31 C 54 18 65 0 83 0 Z","2":"M 16 65 Q 17 55 19 49 L 36 36 L 21 41 C 29 13 45 0 68 0 C 91 0 100 18 95 43 C 88 80 41 94 27 136 Q 51 138 84 128 Q 79 158 57 160 L 3 160 C 4 113 29 93 53 69 C 65 57 72 45 72 30 Q 72 16 63 16 C 50 16 45 33 40 51 Q 36 63 16 65 Z","3":"M 16 57 Q 17 49 20 42 L 37 29 L 23 33 Q 37 0 68 0 C 89 0 100 15 94 39 Q 89 61 64 74 C 81 78 89 93 82 117 C 75 144 57 160 31 160 C 8 160 0 145 5 116 L 27 104 C 21 133 24 144 36 144 C 47 144 56 130 59 112 C 62 92 56 84 33 87 Q 36 71 48 67 C 62 63 72 44 72 28 C 72 20 69 16 62 16 Q 48 16 41 40 Q 35 55 16 57 Z","4":"M 95 0 L 75 93 Q 84 92 92 87 Q 88 108 71 113 L 66 137 Q 61 159 35 160 L 44 117 Q 24 121 3 120 Q 6 99 17 82 L 35 65 L 24 69 C 38 42 61 0 95 0 Z M 66 27 Q 43 55 25 99 Q 38 99 49 97 Z","5":"M 96 0 Q 91 21 70 23 L 46 24 L 36 62 C 46 53 53 50 63 50 C 83 50 92 69 85 101 C 77 140 57 160 31 160 C 9 160 0 145 5 118 L 27 105 C 21 133 24 144 36 144 C 49 144 57 126 61 104 C 66 79 63 69 53 69 C 43 69 34 79 28 92 L 10 92 L 17 59 L 36 45 L 19 50 L 25 20 Q 28 4 44 4 Q 78 5 96 0 Z","6":"M 95 0 Q 87 16 72 20 Q 47 27 36 70 Q 49 55 62 55 C 84 55 91 75 85 103 C 78 139 60 160 33 160 C 5 160 0 136 6 98 L 10 79 Q 21 64 36 53 L 13 67 C 25 21 51 0 94 0 Z M 51 73 C 39 73 31 94 28 113 C 25 133 27 144 36 144 C 48 144 55 128 60 105 C 64 84 61 73 51 73 Z","7":"M 96 0 Q 96 18 86 33 C 61 72 50 100 41 137 Q 36 158 4 160 C 15 109 45 63 72 25 Q 35 24 10 46 L 16 29 L 37 17 L 18 21 Q 25 2 46 2 Q 75 4 96 0 Z","8":"M 66 0 C 89 0 100 18 94 41 Q 88 61 67 74 C 83 85 88 101 81 122 C 73 147 56 160 31 160 C 8 160 0 143 5 119 Q 10 93 36 76 Q 20 66 20 49 L 39 32 L 21 40 Q 29 0 66 0 Z M 63 15 C 54 15 46 27 44 40 Q 41 55 53 66 Q 68 56 72 34 C 74 22 71 15 63 15 Z M 47 85 Q 30 97 27 119 C 24 136 28 145 36 145 C 46 145 55 131 58 116 Q 62 98 47 85 Z","9":"M 65 0 C 93 0 100 23 93 61 C 80 130 58 160 4 160 Q 10 144 27 140 Q 53 132 63 89 Q 52 104 36 104 C 17 104 10 88 14 61 L 34 42 L 16 51 C 24 17 41 0 65 0 Z M 63 16 C 52 16 43 33 39 55 C 35 77 38 86 47 86 C 59 86 68 65 71 44 C 74 26 72 16 63 16 Z",":":"M 25 41 Q 25 70 10 70 Q 1 70 5 58 Q 9 46 25 41 Z M 23 92 Q 23 121 8 121 Q 1 121 4 109 Q 8 97 23 92 Z"}},"Echo":{"stroke":5,"glyphs":{"0":"M 7 65 L 7 47 C 7 23 26 4 50 4 C 74 4 93 23 93 47 C 93 73 80 87 80 113 C 80 130 67 143 50 143 C 33 143 20 130 20 113 L 20 95 M 93 95 L 93 113 C 93 137 74 156 50 156 C 26 156 7 137 7 113 C 7 87 20 73 20 47 C 20 30 33 17 50 17 C 67 17 80 30 80 47 L 80 65","1":"M 8 49 C 34 44 48 26 49 5 L 62 5 L 62 112 C 62 134 71 142 92 142 M 9 62 C 23 59 36 54 49 41 L 49 112 C 49 134 32 142 8 142 M 8 155 L 92 155","2":"M 7 48 C 7 23 26 4 50 4 C 74 4 93 22 93 47 C 93 88 25 100 21 142 L 60 142 C 77 142 88 135 93 122 M 20 48 C 20 30 33 17 50 17 C 67 17 80 29 80 47 C 80 76 7 91 7 155 L 60 155 C 74 155 85 151 93 145","3":"M 7 39 C 10 18 27 4 48 4 C 73 4 91 19 91 42 C 91 63 74 78 50 78 L 37 78 M 20 40 C 22 26 34 17 48 17 C 66 17 78 27 78 42 C 78 56 66 65 50 65 L 37 65 M 81 81 C 89 89 93 100 93 112 C 93 138 74 156 48 156 C 26 156 9 140 7 119 M 37 91 L 50 91 C 68 91 80 99 80 113 C 80 130 66 143 48 143 C 33 143 22 133 20 118","4":"M 61 155 L 61 117 M 74 155 L 74 117 M 93 104 L 7 104 C 7 60 28 23 61 5 M 93 91 L 21 91 C 24 63 38 40 61 21 L 61 78 M 74 5 L 74 78","5":"M 92 5 L 9 5 L 9 83 C 17 71 32 62 50 62 C 68 62 80 79 80 102 C 80 126 67 143 49 143 C 33 143 22 133 20 118 M 92 18 L 22 18 L 22 55 C 30 51 39 49 50 49 C 76 49 93 72 93 102 C 93 132 75 156 49 156 C 26 156 9 140 7 119","6":"M 82 13 C 75 7 64 4 52 4 C 27 4 7 23 7 49 L 7 111 C 7 137 26 156 50 156 C 74 156 93 137 93 111 C 93 85 75 66 51 66 C 38 66 28 72 20 82 L 20 49 C 20 31 34 17 52 17 C 61 17 68 19 74 24 M 20 111 C 20 93 33 79 50 79 C 67 79 80 93 80 111 C 80 129 67 143 50 143 C 33 143 20 129 20 111 Z","7":"M 7 38 C 7 17 20 5 42 5 L 93 5 C 93 49 32 79 32 155 M 20 38 C 20 25 28 18 42 18 L 76 18 C 59 53 19 81 19 155","8":"M 74 63 C 83 56 88 49 88 39 C 88 19 72 4 50 4 C 28 4 12 19 12 39 C 12 61 28 73 49 84 C 67 93 80 101 80 115 C 80 131 67 143 50 143 C 33 143 20 131 20 115 C 20 106 25 99 34 94 M 26 80 C 13 89 7 101 7 115 C 7 138 26 156 50 156 C 74 156 93 138 93 115 C 93 93 75 82 54 71 C 35 61 25 53 25 39 C 25 26 36 17 50 17 C 64 17 75 26 75 39 C 75 46 72 52 65 57","9":"M 18 147 C 25 153 36 156 48 156 C 73 156 93 137 93 111 L 93 49 C 93 23 74 4 50 4 C 26 4 7 23 7 49 C 7 75 25 94 49 94 C 62 94 72 88 80 78 L 80 111 C 80 129 66 143 48 143 C 39 143 32 141 26 136 M 80 49 C 80 67 67 81 50 81 C 33 81 20 67 20 49 C 20 31 33 17 50 17 C 67 17 80 31 80 49 Z",":":"M 14 33 L 24 50 L 14 67 L 4 50 Z M 14 93 L 24 110 L 14 127 L 4 110 Z"}}}/* end outlines */;
  const faces = {
    "Snell Roundhand": "SnellRoundhand-Black",
    "Savoye LET": "SavoyeLetPlain",
    "Avenir Next": "AvenirNext-DemiBold",
    "Baskerville": "Baskerville-SemiBold",
    "DIN Condensed": "DINCondensed-Bold",
    "Futura": "Futura-Medium",
    "Georgia": "Georgia-Bold",
    "Menlo": "Menlo-Bold",
    "American Typewriter": "AmericanTypewriter-Bold",
    "Didot": "Didot-Bold"
  };
  const clocks = new Map();
  const owned = new Map();
  const updating = new Set();
  const fonts = new Map();
  const cards = new Map();
  // A single notification can attach both a cell and a short look. Keep
  // those recycled views from displacing the Live Activity above the list.
  const activities = new Map();
  const cardViews = [
    ["NCNotificationShortLookView", cards],
    ["NCNotificationListCell", cards],
    ["NCNotificationListSupplementaryHostingView", activities]
  ];
  const warnings = new Set();
  let settings, enabled = true, queued = false, prefsChanged = false;
  let generation = 0, settling = false, changedDuringSettle = false, refreshing = false;
  const positive = n => Number.isFinite(n) && n > 0;
  const has = (o, sel) => o && o.respondsToSelector_(sel);
  const read = (o, sel) => has(o, sel) ? o.call(sel) : null;
  const equal = (a, b) => a === b || !!(a && b && a.isEqual_(b));
  const affine = t => Array.isArray(t) && t.length === 6 && t.every(Number.isFinite);
  const matches = (a, b) => affine(a) && affine(b) && a.every((n, i) => Math.abs(n - b[i]) < 0.0001);
  const rect = r => Array.isArray(r) && r.length === 4 && r.every(Number.isFinite) && positive(r[3]);

  function warnOnce(message) {
    if (warnings.has(message)) return;
    warnings.add(message);
    log(message);
  }

  function preferences() {
    const amount = Number(pref("height"));
    const choice = pref("face");
    const glass = pref("liquidGlass");
    settings = {
      factor: positive(amount) ? Math.min(240, Math.max(100, amount)) / 100 : 1.45,
      font: faces[choice] || null,
      design: designs[choice] || null,
      glass: glass == null || !!glass,
      follow: !!pref("followEditor"),
      widgets: !!pref("avoidWidgets")
    };
  }

  // The proxy wrapper can change between calls. Check native identity and only
  // undo values we still own, even if UIKit replaced the label during a transition.
  function release(key) {
    const old = owned.get(key);
    if (!old) return;
    owned.delete(key);
    if (old.art) return removeDrawing(old.art);
    if (matches(old.target.transform(), old.applied)) old.target.setTransform_(old.base);
    if (old.font && equal(old.label.font(), old.font)) old.label.setFont_(old.original);
  }

  function forget(key) {
    clocks.delete(key);
    release(key);
  }

  // UIKit can set a frame during a swipe. With a translated transform still
  // installed that frame write also moves the layer's center. Undo only our
  // transform for this pass and keep the font and restoration record intact.
  function prepareLayout(time) {
    const old = owned.get(time.hash());
    if (old && !old.art && !matches(old.base, old.applied) && matches(old.target.transform(), old.applied)) {
      old.target.setTransform_(old.base);
    }
  }

  function regular(time, vc, wasStyled = false) {
    if (!time || (SUBTITLE && time.isKindOfClass_(SUBTITLE))) return false;
    if (read(vc, "isCompactTimeEffectivelyEnabled") || read(vc, "isPermanentCompactTimeEnabled")) return false;
    if (read(time, "usesLandscapeTimeFontVariant") || read(time, "_isPortrait") === false) return false;
    const screen = read(time.window(), "bounds");
    const slot = time.bounds();
    if (!screen || screen[3] <= screen[2] || slot[3] < 48) return false;
    // During handoff iOS can flag compact mode before the large clock
    // leaves the screen. Preserve only an already styled full-sized view.
    if (read(vc, "_isCompactTimeTransitioning")) {
      return wasStyled && slot[3] >= 72 && slot[2] >= screen[2] * 0.6;
    }
    return !read(vc, "showsCompactTime");
  }

  // Never tell the font renderer that a fixed typeface has a variable height
  // axis. Only offer the editor a capability where we can render the result.
  function canResize(vc) {
    const display = read(vc, "_displayViewIfLoaded");
    const time = read(display, "timeView");
    return !!(regular(time, vc) && read(time, "supportsAdaptiveTextHeight") === false);
  }

  function installEditorHooks() {
    if (cls(CONTROLLER)) {
      hook(CONTROLLER, "supportsAdaptiveTimeTextHeight", (vc, orig) => {
        const supported = orig();
        return supported || (settings.follow && canResize(vc));
      });
      // A fixed font can have no adaptive font provider, leaving a zero
      // range. Supply the slider's limits only for a missing editor metric.
      for (const [selector, factor] of [
        ["minimumAdaptiveTimeTextHeight", 1], ["maximumAdaptiveTimeTextHeight", 2.4]
      ]) {
        hook(CONTROLLER, selector, (vc, orig) => {
          const metric = orig();
          if (positive(metric) || !settings.follow || !read(vc, "usesEditingLayout") || !canResize(vc)) return metric;
          const time = vc._displayViewIfLoaded().timeView();
          const height = read(time, "_baseTightTimeHeight");
          return positive(height) ? height * factor : metric;
        });
      }
      // Fixed faces don't always invalidate their own layout on a drag.
      hook(CONTROLLER, "setAdaptiveTimeTextHeight:", (vc, orig) => {
        orig();
        if (settings.follow && read(vc, "usesEditingLayout")) {
          const time = read(read(vc, "_displayViewIfLoaded"), "timeView");
          if (time && read(time, "supportsAdaptiveTextHeight") === false) time.setNeedsLayout();
        }
      });
    }

    // Some releases host Customize in a separate process. This hook only
    // operates on an in-process editor with an explicit wallpaper opt-in.
    const editor = "PREditorRootViewController";
    if (cls(editor)) {
      hook(editor, "isAdaptiveTimeAllowed", (self, orig) => {
        const allowed = orig();
        if (allowed || !settings.follow || read(self, "isCompactTitleReticleActive")) return allowed;
        const env = read(read(self, "editor"), "environment");
        if (read(env, "isAdaptiveTimeDisabled") !== false) return allowed;
        const look = read(self, "currentLook");
        return !!(look && has(self, "timeViewControllerForLook:") && canResize(self.timeViewControllerForLook_(look)));
      });
    }
  }

  function shortTime(time, label) {
    const four = read(time, "fourDigitTime");
    if (four != null) return !four;
    const text = read(label, "text") || read(time, "displayString");
    return typeof text === "string" && (text.match(/[0-9٠-٩۰-۹]/g) || []).length === 3;
  }

  // Read only the string the system is actually displaying. Never guess an
  // hour format, a time zone or a second clock from the app's local time.
  function clockText(time, label) {
    let text = read(time, "displayString");
    if (typeof text !== "string" || !text) text = read(label, "text");
    if (typeof text !== "string" || !text) text = read(read(label, "attributedText"), "string") || read(time, "_timeString");
    if (typeof text !== "string") return null;
    const clean = text.replace(/[\s\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g, "")
                      .replace(/[.∶：]/, ":");
    return /^(?:[01]?\d|2[0-3]):[0-5]\d$/.test(clean) ? clean : null;
  }

  // Georgia uses old-style numerals. A 4 descends, while an 8 reaches the
  // cap line. Fit the union of the visible numerals, including descenders.
  function georgiaMetrics(text, cap) {
    if (!text) return { height: cap, down: 0, right: 0 };
    const top = /[68]/.test(text) ? 1.03 : /[01239]/.test(text) ? 0.78 : /4/.test(text) ? 0.777 : 0.76;
    const depth = /[34579]/.test(text) ? 0.26 : /[068]/.test(text) ? 0.025 : 0.02;
    const left = [103,117,110,52,49,56,103,89,104,84][Number(text[0])];
    const right = [103,57,89,103,69,86,84,-9,104,103][Number(text[text.length - 1])];
    return { height: cap * (top + depth), down: cap * (1 - top + depth) / 2, right: cap * (left - right) / 2838 };
  }

  // Each digit has a 100 x 160 box. An optional second path carries the fine
  // pen behind the marker so crossings never cut holes in its glass mask.
  function clockPath(design, text) {
    const path = cls("UIBezierPath").bezierPath();
    const pen = design.pen ? cls("UIBezierPath").bezierPath() : null;
    function append(target, commands, x, scale = 1) {
      const ops = commands.split(" ");
      let i = 0;
      const point = () => [x + scale * Number(ops[i++]), Number(ops[i++])];
      while (i < ops.length) {
        const op = ops[i++];
        if (op === "M") target.moveToPoint_(point());
        else if (op === "L") target.addLineToPoint_(point());
        else if (op === "Q") {
          const control = point();
          target.addQuadCurveToPoint_controlPoint_(point(), control);
        } else if (op === "C") {
          const a = point(), b = point();
          target.addCurveToPoint_controlPoint1_controlPoint2_(point(), a, b);
        } else if (op === "Z") target.closePath();
        else throw Error("Invalid clock outline");
      }
    }
    let x = 0;
    for (const ch of text) {
      append(path, design.glyphs[ch], x);
      if (pen) {
        if (x) append(pen, design.bridge, x);
        append(pen, design.pen[ch], x);
      }
      x += (ch === ":" ? 28 : 100) + 7;
    }
    const width = x - 7;
    // The flourish starts one unit inside the final digit in a 349-unit H:MM.
    if (pen) append(pen, design.sweep, 0, (width - 1) / 348);
    return { path, width, pen };
  }

  function setPen(art, path, width, weight) {
    if (!path) {
      if (art.pen) art.pen.removeFromSuperlayer();
      art.pen = null;
      return;
    }
    if (!art.pen) {
      art.pen = cls("CAShapeLayer").layer();
      art.pen.setContentsScale_(device.scale || 3);
      art.pen.setLineCap_("round");
      art.pen.setLineJoin_("round");
      art.pen.setFillColor_(null);
      whenGone(art.pen, "setHidden:", 1);
    }
    art.pen.setLineWidth_(weight);
    art.pen.setBounds_([0, 0, width, 160]);
    art.pen.setPath_(path.CGPath());
  }

  function removeGlass(art) {
    if (!art.glass) return;
    const view = art.glass.view;
    art.glass = null;
    try {
      view.removeFromSuperview();
    } catch (error) {
      view.setHidden_(true);
      warnOnce("Could not detach the glass view: " + error);
    }
  }

  function removeDrawing(art) {
    if (art.hidden && art.original.isHidden()) art.original.setHidden_(false);
    try {
      removeGlass(art);
    } finally {
      art.shape.removeFromSuperlayer();
      if (art.backdrop) art.backdrop.layer.removeFromSuperlayer();
      if (art.pen) art.pen.removeFromSuperlayer();
    }
  }

  // The native material must be masked on the effect view itself. UIKit
  // cannot composite it under a masked ancestor. Leave those masks alone.
  function supportsGlass(parent) {
    if (!has(parent, "insertSubview:aboveSubview:") ||
        !has(cls("UIGlassEffect"), "effectWithStyle:") ||
        !cls("UIVisualEffectView") || !cls("UIView")) return false;
    for (let view = parent, i = 0; view; view = view.superview()) {
      if (++i > 40 || view.layer().mask() || view.maskView()) return false;
    }
    return true;
  }

  // A glass clock can have a white label even when Customize has a
  // completely different title style. Read only the clock's own palette.
  function clockPaint(time, label, target, vc) {
    const white = cls("UIColor").whiteColor();
    const clear = cls("UIColor").clearColor();
    const traits = read(target, "traitCollection");
    function resolved(value) {
      if (!value || typeof value.respondsToSelector_ !== "function") return null;
      if (!has(value, "CGColor")) value = read(value, "color");
      if (!has(value, "colorWithAlphaComponent:") || !has(value, "CGColor")) return null;
      if (traits && has(value, "resolvedColorWithTraitCollection:")) {
        value = value.resolvedColorWithTraitCollection_(traits);
      }
      return equal(value, clear) ? null : value;
    }
    let color, appearance = 0;
    try {
      // The nearest controller can be a hosting child of the time editor.
      for (let i = 0; vc && i < 4 && !has(vc, "titleContentStyle"); i++) {
        const owner = read(vc, "parentViewController");
        if (!owner) break;
        vc = owner;
      }
      const style = read(vc, "titleContentStyle");
      const ui = read(time, "glassInterfaceStyle") || read(vc, "timeGlassInterfaceStyle");
      if (ui === 1 || ui === 2) appearance = ui;
      if (style) {
        color = resolved(read(style, "effectiveColor")) || resolved(read(style, "color"));
        if ((!color || equal(color, white)) && has(vc, "effectiveTitleTextColorForStyle:")) {
          color = resolved(vc.effectiveTitleTextColorForStyle_(style)) || color;
        }
        if (!color || equal(color, white)) {
          const palette = read(style, "variationAppliedColors") || read(style, "colors");
          const first = Array.isArray(palette) ? palette[0] : read(palette, "firstObject");
          color = resolved(first) || resolved(read(style, "vibrancyEffectColor")) || color;
        }
      }
      if (!color || equal(color, white)) {
        color = resolved(read(read(vc, "vibrancyConfiguration"), "color")) ||
                resolved(read(vc, "textColor")) || color;
      }
    } catch (error) {
      warnOnce("Clock style unavailable: " + error);
    }
    if (!color || equal(color, white)) {
      color = resolved(read(time, "primaryTextColor")) || resolved(read(label, "textColor")) || white;
    }
    return { color, appearance, tint: equal(color, white) ? null : color };
  }

  function glassEffect(tint) {
    const effect = cls("UIGlassEffect").effectWithStyle_(1); // UIGlassEffectStyleClear
    if (!effect) throw Error("Glass material unavailable");
    if (has(effect, "setInteractive:")) effect.setInteractive_(false);
    // Leave automatic glass clear so the underlying wallpaper supplies
    // local colour. A chosen hue belongs on the material as well as the ink.
    if (tint && has(effect, "setTintColor:")) effect.setTintColor_(tint.colorWithAlphaComponent_(0.24));
    return effect;
  }

  function makeGlass(tint) {
    const view = cls("UIVisualEffectView").alloc().initWithEffect_(glassEffect(tint));
    if (!has(view, "setMaskView:")) throw Error("Glass mask unavailable");
    view.setUserInteractionEnabled_(false);
    if (has(view, "setAccessibilityElementsHidden:")) view.setAccessibilityElementsHidden_(true);
    const corners = cls("UICornerConfiguration"), radius = cls("UICornerRadius");
    if (has(view, "setCornerConfiguration:") && has(corners, "configurationWithRadius:") &&
        has(radius, "fixedRadius:")) {
      view.setCornerConfiguration_(corners.configurationWithRadius_(radius.fixedRadius_(0)));
    }
    return { view, layer: view.layer(), tint };
  }

  function digitMask(art, width, height) {
    const layer = cls("CAShapeLayer").layer();
    const white = cls("UIColor").whiteColor().CGColor();
    if (!white) throw Error("Missing mask color");
    const stroke = art.design.stroke;
    layer.setBounds_([0, 0, art.width, 160]);
    layer.setPosition_([width / 2, height / 2]);
    layer.setAffineTransform_([width / art.width, 0, 0, height / 160, 0, 0]);
    layer.setPath_(art.path.CGPath());
    if (has(layer, "path") && !layer.path()) throw Error("Mask outline unavailable");
    layer.setContentsScale_(device.scale || 3);
    layer.setFillRule_("even-odd");
    layer.setLineJoin_("round");
    layer.setLineCap_("round");
    layer.setLineWidth_(stroke);
    layer.setFillColor_(stroke ? null : white);
    layer.setStrokeColor_(stroke ? white : null);
    return layer;
  }

  function updateGlass(art, parent, target, frame, paint) {
    if (!settings.glass || art.glassFailed) {
      removeGlass(art);
      if (!settings.glass) art.glassFailed = false;
      return;
    }
    try {
      if (!supportsGlass(parent)) return removeGlass(art);
      const glass = art.glass || (art.glass = makeGlass(paint.tint));
      const view = glass.view;
      if (!equal(glass.tint, paint.tint)) {
        view.setEffect_(glassEffect(paint.tint));
        glass.tint = paint.tint;
        glass.path = null;
      }
      if (glass.appearance !== paint.appearance && has(view, "setOverrideUserInterfaceStyle:")) {
        view.setOverrideUserInterfaceStyle_(paint.appearance);
        glass.appearance = paint.appearance;
      }
      const width = frame[2], height = frame[3];
      if (!glass.frame || frame.some((n, i) => n !== glass.frame[i])) view.setFrame_(frame);
      // UIKit copies a mask into the material's internal views. Supply a
      // fresh mask on resize or rollover, even for equal-width minutes.
      if (!glass.frame || glass.path !== art.path || glass.frame[2] !== width || glass.frame[3] !== height) {
        const mask = cls("UIView").alloc().initWithFrame_([0, 0, width, height]);
        mask.setOpaque_(false);
        mask.layer().addSublayer_(digitMask(art, width, height));
        view.setMaskView_(mask);
        if (!view.maskView()) throw Error("Glass view dropped the digit mask");
        glass.path = art.path;
      }
      glass.frame = frame;
      if (!equal(view.superview(), parent)) {
        glass.layer.setZPosition_(art.original.zPosition());
        parent.insertSubview_aboveSubview_(view, target);
        if (!equal(view.superview(), parent)) throw Error("Glass view did not attach");
        whenGone(view, "setHidden:", 1);
      }
    } catch (error) {
      removeGlass(art);
      art.glassFailed = true;
      warnOnce("Using the translucent clock finish: " + error);
    }
  }

  // Some Lock Screens already mask the time container, which rules out
  // UIVisualEffectView. Filter the live backdrop through the same outline
  // there. No snapshots or wallpaper files are needed.
  function updateBackdrop(art, container, frame) {
    if (!settings.glass || art.glass || art.backdropFailed) {
      if (art.backdrop) art.backdrop.layer.removeFromSuperlayer();
      art.backdrop = null;
      if (!settings.glass) art.backdropFailed = false;
      return;
    }
    try {
      if (!art.backdrop) {
        const backdrop = cls("CABackdropLayer"), filter = cls("CAFilter");
        if (!has(backdrop, "layer") || !has(filter, "filterWithType:")) return;
        const blur = filter.filterWithType_("gaussianBlur");
        const saturation = filter.filterWithType_("colorSaturate");
        if (!blur || !saturation) return;
        blur.setValue_forKey_(5, "inputRadius");
        saturation.setValue_forKey_(1.75, "inputAmount");
        const layer = backdrop.layer();
        layer.setFilters_([blur, saturation]);
        layer.setZPosition_(art.original.zPosition());
        art.backdrop = { layer };
      }
      const surface = art.backdrop, layer = surface.layer, previous = surface.frame;
      if (!previous || frame.some((n, i) => n !== previous[i])) layer.setFrame_(frame);
      if (!previous || surface.path !== art.path || frame[2] !== previous[2] || frame[3] !== previous[3]) {
        const mask = digitMask(art, frame[2], frame[3]);
        layer.setMask_(mask);
        if (!equal(mask, layer.mask())) throw Error("No backdrop mask");
        surface.path = art.path;
      }
      surface.frame = frame;
      if (!equal(layer.superlayer(), container)) {
        whenGone(layer, "setHidden:", 1);
        container.insertSublayer_above_(layer, art.original);
        if (!equal(layer.superlayer(), container)) throw Error("Backdrop did not attach");
      }
    } catch (error) {
      if (art.backdrop) art.backdrop.layer.removeFromSuperlayer();
      art.backdrop = null;
      art.backdropFailed = true;
      warnOnce("Using transparent clock ink: " + error);
    }
  }

  // Keep a readable clock tint above the glass. A narrow, offset highlight
  // follows every contour, including the open strokes of Orbit and Echo.
  function finishDrawing(art, paint) {
    const { color } = paint;
    const mode = !settings.glass ? "solid" : art.glass ? "glass" : art.backdrop ? "backdrop" : "tinted";
    if (mode === art.mode && equal(art.color, color)) return;
    const shape = art.shape, stroke = art.design.stroke;
    // The automatic glass style often reports neutral white. Keep enough
    // of the live material visible for opposite sides to pick up different hues.
    const base = mode === "glass" ? 0.20 : mode === "backdrop" ? 0.34 : 0.41;
    const opacity = mode === "solid" ? 0.94 : base + (stroke ? 0.12 : 0) + (paint.tint ? 0.08 : 0);
    const tint = color.colorWithAlphaComponent_(opacity).CGColor();
    if (!tint) throw Error("No clock color");
    shape.setFillColor_(stroke ? null : tint);
    shape.setStrokeColor_(stroke ? tint : null);
    if (art.pen) art.pen.setStrokeColor_(color.colorWithAlphaComponent_(settings.glass ? 0.68 : 0.85).CGColor());
    if (mode === "solid") {
      if (art.rim) art.rim.removeFromSuperlayer();
      art.rim = null;
    } else if (has(shape, "addSublayer:")) {
      const rim = art.rim || cls("CAShapeLayer").layer();
      const offset = stroke ? stroke * 0.2 : 0.32;
      rim.setBounds_([0, 0, art.width, 160]);
      rim.setPosition_([art.width / 2 - offset, 80 - offset]);
      rim.setPath_(art.path.CGPath());
      rim.setContentsScale_(device.scale || 3);
      rim.setLineCap_("round");
      rim.setLineJoin_("round");
      rim.setLineWidth_(stroke ? 1.25 : 0.95);
      rim.setFillColor_(null);
      rim.setStrokeColor_(color.colorWithAlphaComponent_(stroke ? 0.64 : 0.74).CGColor());
      if (!art.rim) shape.addSublayer_(rim);
      art.rim = rim;
    }
    art.color = color;
    art.mode = mode;
  }

  function drawClock(time, label, target, text, transform, ink, previous, vc) {
    const parent = target.superview(), original = target.layer();
    const container = parent && parent.layer();
    if (!container || (!previous && original.isHidden())) return null;
    const design = settings.design;
    const art = previous || { shape: cls("CAShapeLayer").layer(), original };
    const shape = art.shape;
    const transaction = cls("CATransaction");
    transaction.begin();
    try {
      transaction.setDisableActions_(true);
      if (art.text !== text || art.design !== design) {
        const { path, width, pen } = clockPath(design, text);
        const cg = path.CGPath();
        if (!cg) throw Error("No numeral outline");
        shape.setPath_(cg);
        if (has(shape, "path") && !shape.path()) throw Error("Clock layer rejected the outline");
        shape.setBounds_([0, 0, width, 160]);
        shape.setFillRule_("even-odd");
        shape.setLineWidth_(design.stroke);
        shape.setLineCap_("round");
        shape.setLineJoin_("round");
        shape.setContentsScale_(device.scale || 3);
        shape.setShadowOpacity_(0.22);
        shape.setShadowOffset_([0, 1]);
        shape.setShadowRadius_(3);
        setPen(art, pen, width, design.weight);
        Object.assign(art, { text, design, width, path, color: null });
      }
      const paint = clockPaint(time, label, target, vc);
      const slot = parent.convertRect_fromView_(time.bounds(), time);
      const position = original.position(), anchor = original.anchorPoint();
      const size = target.bounds();
      const center = slot[0] + slot[2] / 2;
      const y = position[1] + transform[5] + (0.5 - anchor[1]) * size[3] * transform[3];
      const width = Math.min(slot[2] - 6, time.window().bounds()[2] * (text.length === 4 ? 0.79 : 0.89)) * transform[0];
      const height = transform[3] * ink;
      if (!positive(width) || !positive(height) || !Number.isFinite(center + y)) throw Error("Clock bounds unavailable");
      const scale = [width / art.width, 0, 0, height / 160, 0, 0];
      shape.setPosition_([center, y]);
      shape.setAffineTransform_(scale);
      if (art.pen) {
        art.pen.setPosition_([center, y]);
        art.pen.setAffineTransform_(scale);
      }
      const frame = [center - width / 2, y - height / 2, width, height];
      updateGlass(art, parent, target, frame, paint);
      updateBackdrop(art, container, frame);
      finishDrawing(art, paint);
      // Stay inside the clock's compositor group, below any foreground
      // wallpaper subject. Never change a wallpaper mask or its z-order.
      const material = art.glass || art.backdrop;
      const below = material ? material.layer : original;
      const moved = !equal(shape.superlayer(), container) || !equal(art.below, below);
      if (moved) {
        shape.setZPosition_(original.zPosition());
        container.insertSublayer_above_(shape, below);
        if (!equal(shape.superlayer(), container)) throw Error("Clock layer unavailable");
        art.below = below;
      }
      if (art.pen && (moved || !equal(art.pen.superlayer(), container))) {
        art.pen.setZPosition_(original.zPosition());
        container.insertSublayer_below_(art.pen, material ? material.layer : shape);
      }
      if (!previous) {
        whenGone(shape, "setHidden:", 1);
        whenGone(original, "setHidden:", 0);
      }
      if (!original.isHidden()) original.setHidden_(true);
      art.hidden = true;
      return art;
    } catch (error) {
      if (!previous) removeDrawing(art);
      throw error;
    } finally {
      transaction.commit();
    }
  }

  function fitFont(name, time, label, natural) {
    // The label's intrinsic bounds change after setFont:. Feeding those back
    // into the next pass can reduce a three-digit time to a fraction of a point.
    const slot = time.bounds();
    const width = Math.floor(Math.min(slot[2], time.window().bounds()[2] * 0.90));
    const height = Math.floor(Math.min(slot[3], natural * 1.6));
    const short = shortTime(time, label);
    const key = [name, width, height, Math.round(natural), short].join("/");
    if (fonts.has(key)) return fonts.get(key);
    const ui = cls("UIFont");
    const sample = ui && ui.fontWithName_size_(name, 100);
    if (!sample) {
      warnOnce("Font unavailable on this device: " + name + ". Keeping the iOS face.");
      return null;
    }
    // Keep a constant width budget through minute changes within each format.
    const string = cls("NSAttributedString");
    let span = 0;
    if (string) {
      const specimen = string.alloc().initWithString_attributes_(short ? "8:88" : "88:88", { NSFont: sample });
      const size = read(specimen, "size");
      if (size) span = size[0];
    }
    const ratio = Math.min(natural / sample.capHeight(), height / sample.lineHeight(),
                           positive(span) ? (width - 4) / span : 1.5);
    if (!positive(ratio) || ratio < 0.45 || ratio > 2) return null;
    const font = ui.fontWithName_size_(name, Math.floor(1000 * ratio) / 10);
    if (!font) return null;
    const desired = (width - 4) * (short ? 0.88 : 1);
    const stretch = positive(span) ? Math.min(1.35, Math.max(1, desired / (span * ratio))) : 1;
    const result = { font, stretch };
    if (fonts.size >= 24) fonts.clear();
    fonts.set(key, result);
    return result;
  }

  const dateRows = ["subtitleView", "customSubtitleView", "subtitleComplicationView",
                    "transientSubtitleView", "inlineComplicationView"];
  const widgetRows = ["complicationRowView", "complicationBottomRowView"];

  function displayFor(time, vc) {
    const display = read(vc, "_displayViewIfLoaded");
    if (display && has(display, "subtitleView")) return display;
    // A hosting controller can sit between the time and its display.
    let parent = read(time, "superview");
    for (let i = 0; parent && i < 8; i++, parent = read(parent, "superview")) {
      if (has(parent, "subtitleView") || has(parent, "inlineComplicationView")) return parent;
    }
    return display;
  }

  function visibleRows(display, selectors) {
    const rows = [];
    for (const name of selectors) {
      const row = read(display, name);
      if (!row || row.isHidden() || row.alpha() <= 0) continue;
      if (has(row, "window") && !row.window()) continue;
      if ((selectors === widgetRows || name.endsWith("ComplicationView")) &&
          has(row, "contentView") && !row.contentView()) continue;
      rows.push(row);
    }
    return rows;
  }

  // Track attachment changes instead of walking every window on each layout.
  // Only geometry is needed. Drop detached cards and bound the working set.
  function trackCard(card, group) {
    const key = card.hash();
    if (!card.window()) return group.delete(key);
    if (!group.has(key) && group.size >= 12) group.delete(group.keys().next().value);
    group.set(key, card);
  }

  function candidateCards(time) {
    const candidates = [];
    if (!cards.size && !activities.size) return candidates;
    const window = time.window();
    for (const group of [activities, cards]) {
      for (const [key, card] of group) {
        const owner = card.window();
        if (!owner) group.delete(key);
        else if (equal(owner, window) && !card.isHidden() && card.alpha() > 0.01) {
          const activity = group === activities;
          // Supplementary containers can outlive the card they hosted.
          if (activity && has(card, "hostedView") && !card.hostedView()) continue;
          candidates.push({ card, activity });
        }
      }
    }
    return candidates;
  }

  // A notification cell can stay attached while its list is hidden or
  // scrolled away. Measure the visible intersection in the clock's parent.
  function cardEdge(parent, { card, activity }, centerX, minWidth, top, smallestBottom, bottom) {
    const frame = parent.convertRect_fromView_(card.bounds(), card);
    if (!rect(frame) || frame[2] < minWidth || frame[1] - 8 >= bottom) return Infinity;
    let [left, y, width, height] = frame;
    let right = left + width, end = y + height;
    if (end <= top || left > centerX || right < centerX) return Infinity;
    let moving = false, opacity = card.alpha();
    for (let view = read(card, "superview"), i = 0; view; view = read(view, "superview")) {
      if (++i > 40 || read(view, "isHidden")) return Infinity;
      opacity *= read(view, "alpha") ?? 1;
      if (opacity <= 0.01) return Infinity;
      if (read(view, "clipsToBounds")) {
        const clip = parent.convertRect_fromView_(view.bounds(), view);
        if (!rect(clip)) return Infinity;
        left = Math.max(left, clip[0]);
        right = Math.min(right, clip[0] + clip[2]);
        y = Math.max(y, clip[1]);
        end = Math.min(end, clip[1] + clip[3]);
        if (end <= y || end <= top || y - 8 >= bottom ||
            right - left < minWidth || left > centerX || right < centerX) return Infinity;
      }
      if (y - 8 < smallestBottom && !moving && has(view, "isDragging")) {
        moving = view.isDragging() || read(view, "isDecelerating");
      }
    }
    // Ignore parked cells beside the date. The top activity can remain
    // close to the clock after scrolling stops, outside the scroll view.
    return y - 8 < smallestBottom && !moving && !(activity && y > top) ? Infinity : y - 8;
  }

  function isUpperDate(time, row, bounds, frame, middle) {
    const local = has(time, "convertRect:fromView:") && time.convertRect_fromView_(bounds, row);
    const slot = time.bounds();
    if (rect(local) ? local[1] + local[3] / 2 <= slot[1] + slot[3] / 2 : frame[1] + frame[3] / 2 <= middle) {
      return true;
    }
    // During a compact transition even the whole time slot can move above
    // the stationary header. Don't put a large clock in the status bar.
    const window = time.window();
    const screen = window.bounds();
    const absolute = has(window, "convertRect:fromView:") && window.convertRect_fromView_(bounds, row);
    return rect(absolute) && absolute[1] + absolute[3] / 2 < screen[1] + screen[3] * 0.14;
  }

  // Work in the untransformed parent. The glass host can fill the entire
  // adaptive slot, with a single line of text centered inside it. Scaling
  // that empty padding as if it were ink pushes the time far below the date.
  function fitBetweenRows(target, bounds, base, proposed, minimumScale, ink, rows) {
    const { time, dates, widgets, notifications, down } = rows;
    const parent = read(target, "superview");
    const layer = read(target, "layer");
    const position = read(layer, "position");
    const anchor = read(layer, "anchorPoint");
    if (!has(parent, "convertRect:fromView:") || !position || !anchor || base[3] <= 0) return null;
    const width = bounds[2], height = bounds[3];
    const horizontal = proposed[1] * width;
    const origin = position[1] + Math.min(0, horizontal) - horizontal * anchor[0];
    const middle = origin + base[5] + Math.abs(horizontal) / 2 + base[3] * height * (0.5 - anchor[1]);
    // Allow 7% on each side for overshoot and differences in font baselines.
    const line = ink ? ink * 1.14 : height;
    const offset = height * (0.5 - anchor[1]) + down - line / 2;
    let above = -Infinity, below = Infinity;
    for (const row of [...dates, ...widgets]) {
      const rowBounds = row.bounds();
      const frame = parent.convertRect_fromView_(rowBounds, row);
      if (!rect(frame)) return null;
      const y = frame[1], bottom = y + frame[3];
      if (dates.includes(row)) {
        // The label can cross the date while the notification list is moving.
        // Identify the row from the outer clock, then apply the spacing in
        // the label parent's coordinates. A genuine lower date stays below.
        if (isUpperDate(time, row, rowBounds, frame, middle)) above = Math.max(above, bottom + 6);
        else below = Math.min(below, y - 6);
      } else if (y > (Number.isFinite(above) ? above : middle)) below = Math.min(below, y - 8);
    }
    const top = ink && Number.isFinite(above) ? above :
      Math.max(above, origin + proposed[5] + proposed[3] * offset);
    const minimum = base[3] * minimumScale;
    const available = edge => (edge - top - Math.abs(horizontal)) / line;
    let vertical = Math.min(proposed[3], available(below));
    if (vertical < minimum - 0.0001) return null;
    // A moving notification is transient. Keep the selected face in a
    // smaller readable size until iOS switches to its compact status clock.
    if (notifications.length) {
      const centerX = position[0] + base[4], minWidth = time.window().bounds()[2] / 2;
      const floor = minimum * 0.68, start = top + Math.abs(horizontal);
      for (const card of notifications) {
        const edge = cardEdge(parent, card, centerX, minWidth, top, start + line * floor, start + line * vertical);
        vertical = Math.min(vertical, Math.max(floor, available(edge)));
        if (vertical <= floor) break;
      }
      if (!ink && vertical < minimum) return null;
    }
    const result = proposed.slice();
    if (vertical < minimum) {
      // Once an outline reaches its unstretched height, scale both axes
      // together so the loops and fine line don't flatten during a swipe.
      const squeeze = settings.design ? vertical / minimum : 0.5 + 0.5 * vertical / minimum;
      result[0] *= squeeze;
      result[1] *= squeeze;
    }
    result[2] *= vertical / proposed[3];
    result[3] = vertical;
    result[5] = top - origin - vertical * offset;
    return result;
  }

  function style(time, key) {
    const native = read(time, "supportsAdaptiveTextHeight");
    const custom = settings.font || settings.design;
    if (native == null || (native && !custom)) return release(key);
    const vc = read(time, "_viewControllerForAncestor");
    if (!regular(time, vc, !!custom && owned.has(key))) return release(key);

    // Glass clocks may supply a SwiftUI label adapter instead of a UIView.
    const label = read(time, "textLabel");
    const target = has(label, "setTransform:") ? label : read(label, "view") || read(time, "contentView");
    if (!has(target, "setTransform:")) return release(key);
    let old = owned.get(key);
    if (old && (!equal(old.target, target) || !equal(old.label, label) || !!old.art !== !!settings.design)) {
      release(key);
      old = null;
    }
    // A new glass adapter can still point to the same hosting view. Read
    // its transform after restoring the previous adapter's contribution.
    const bounds = target.bounds();
    const current = target.transform();
    if (!bounds || !affine(current)) return release(key);
    const base = old && matches(current, old.applied) ? old.base : current;
    const original = read(label, "font");
    const keepsFont = old && old.font && equal(original, old.font);
    const originalFont = keepsFont ? old.original : original;
    const tight = keepsFont ? old.natural : read(time, "_baseTightTimeHeight");
    const natural = positive(tight) ? tight : read(read(time, "primaryFont") || originalFont, "capHeight");
    if (!positive(natural)) return release(key);
    const text = settings.design || settings.font === "Georgia-Bold" ? clockText(time, label) : null;
    const drawing = !!settings.design;
    if (drawing && !text) return release(key);
    if (drawing && !old && (!cls("UIBezierPath") || !cls("CAShapeLayer") ||
        !cls("CATransaction") || typeof whenGone !== "function")) return release(key);
    const fitted = settings.font && originalFont && has(label, "setFont:") ?
      fitFont(settings.font, time, label, natural) : null;
    const font = fitted && fitted.font;
    if (!font && !drawing && native) return release(key);
    if (!positive(bounds[2]) || !positive(bounds[3])) {
      // Seed an empty host with a legible font so it gets an intrinsic size.
      if (!font) return release(key);
      owned.set(key, { target, label, original: originalFont, font, natural, base, applied: base });
      if (!matches(current, base)) target.setTransform_(base);
      if (!equal(original, font)) label.setFont_(font);
      return;
    }

    const display = displayFor(time, vc);
    const viewHeight = read(time, "adaptiveTextHeight");
    const controllerHeight = read(vc, "adaptiveTimeTextHeight");
    // An unset height can be a very large floating-point sentinel.
    const plausible = n => positive(n) && n <= natural * 4;
    const live = native && read(time, "_effectiveAdaptiveTextHeight");
    const saved = plausible(controllerHeight) ? controllerHeight : viewHeight;
    const request = plausible(live) ? live : saved;
    const compressed = plausible(live) && plausible(saved) && saved > natural + 1 && live <= natural + 1;
    const follows = settings.follow && plausible(request) &&
      (request > natural + 1 || compressed || (request >= natural - 1 && read(vc, "usesEditingLayout")));
    let wanted = follows ? request : natural * settings.factor;
    const boxHeight = time.bounds()[3];
    const rendered = plausible(live) ? live : viewHeight;
    const existing = native && plausible(rendered) && rendered <= boxHeight ? rendered : natural;
    const top = (boxHeight - existing) / 2;
    wanted = Math.min(wanted, natural * (follows ? 3.5 : 2.4));
    const dates = visibleRows(display, dateRows);
    const widgets = settings.widgets ? visibleRows(display, widgetRows) : [];
    const notifications = candidateCards(time);
    if (!dates.length && has(time, "convertRect:fromView:")) {
      for (const row of widgets) {
        const frame = time.convertRect_fromView_(row.bounds(), row);
        if (frame && frame[2] > 0 && frame[3] > 0 && frame[1] > top) {
          wanted = Math.min(wanted, frame[1] - top - 8);
        }
      }
    }
    wanted = Math.max(natural, wanted);
    const cap = font ? font.capHeight() : natural;
    const metrics = font && settings.font === "Georgia-Bold" ? georgiaMetrics(text, cap) :
      { height: cap, down: 0, right: 0 };
    const ink = metrics.height;
    if (!positive(ink) || (!font && !drawing && wanted === natural)) return release(key);

    // Keep UIKit's transform separate. Cap the stretch even if iOS passes a
    // stale adaptive height while switching between clock sizes.
    const [a, b, c, d, x, y] = base;
    const stretch = fitted ? fitted.stretch : 1;
    const scale = Math.min(3.5, wanted / ink);
    const shift = (scale * ink - existing) / 2 - scale * metrics.down;
    const proposed = [a * stretch, b * stretch, c * scale, d * scale,
                      x + c * shift - a * stretch * metrics.right, y + d * shift];
    const applied = dates.length || notifications.length ?
      fitBetweenRows(target, bounds, base, proposed, natural / ink, font || drawing ? ink : 0,
                     { time, dates, widgets, notifications, down: metrics.down }) : proposed;
    if (!affine(applied)) return release(key);
    if (drawing) {
      const art = drawClock(time, label, target, text, applied, ink, old && old.art, vc);
      if (!art) return release(key);
      owned.set(key, { target, label, art });
      return;
    }
    owned.set(key, { target, label, original: originalFont, font, natural, base, applied });
    if (font && !equal(original, font)) label.setFont_(font);
    else if (!font && keepsFont) label.setFont_(originalFont);
    if (!matches(current, applied)) target.setTransform_(applied);
  }

  function update(time) {
    if (!enabled) return;
    const key = time.hash();
    // Inserting a sibling into a stack can synchronously request layout.
    if (updating.has(key)) return;
    updating.add(key);
    try {
      if (!time.window()) return forget(key);
      if (!clocks.has(key)) {
        if (clocks.size >= 16) forget(clocks.keys().next().value);
        clocks.set(key, time);
      }
      style(time, key);
    }
    catch (error) {
      warnOnce("Skipped an unsupported clock layout: " + error);
      release(key);
    } finally {
      updating.delete(key);
    }
  }

  function start() {
    preferences();
    for (const [name, group] of cardViews) {
      if (cls(name)) for (const card of views(name)) trackCard(card, group);
    }
    for (const time of views(TIME)) update(time);
  }

  // Coalesce a burst of card changes or slider events. Only the initial
  // scan walks all windows, and only a settings change rereads preferences.
  function refreshClocks() {
    if (prefsChanged) preferences();
    prefsChanged = false;
    refreshing = true;
    try {
      for (const time of clocks.values()) update(time);
    } finally {
      refreshing = false;
    }
  }

  function scheduleUpdate() {
    if (queued || !enabled) return;
    const session = generation;
    queued = true;
    after(0.02, () => {
      if (!enabled || session !== generation) return;
      queued = false;
      refreshClocks();
    });
  }

  // A parent layout or the last frame of a compact transition can change
  // the clock's position without another time layout. Check again after the
  // animation, sharing the pending callbacks across all signals in a burst.
  function motionChanged() {
    if (!enabled || refreshing || !clocks.size) return;
    scheduleUpdate();
    if (settling) {
      changedDuringSettle = true;
      return;
    }
    settling = true;
    const session = generation;
    after(0.36, function finish() {
      if (!enabled || session !== generation) return;
      refreshClocks();
      if (changedDuringSettle) {
        changedDuringSettle = false;
        after(0.36, finish);
      } else settling = false;
    });
  }

  // Respond to the first movement immediately. Share a deferred read
  // across subsequent callbacks, including rows UIKit positions on return.
  function listMoved() {
    if (refreshing || !clocks.size || (!owned.size && !settings.font && !settings.design)) return;
    const first = !settling && !queued;
    motionChanged();
    if (first) refreshClocks();
  }

  // Customize can finish restoring the list and adaptive height after the
  // normal layout callbacks. Make one final read, even without a minute tick.
  let pendingHandoff = null;
  function handoffChanged() {
    if (!enabled || refreshing || !clocks.size) return;
    motionChanged();
    if (pendingHandoff === generation) return;
    const session = generation;
    pendingHandoff = session;
    after(1.05, () => {
      if (!enabled || generation !== session) return;
      pendingHandoff = null;
      refreshClocks();
    });
  }

  function observe(name, selector, callback) {
    const type = cls(name);
    if (!has(type, "instancesRespondToSelector:") || !type.instancesRespondToSelector_(selector)) return false;
    return hook(name, selector, (view, orig) => {
      orig();
      if (enabled) callback(view);
    });
  }

  function installMotionHooks() {
    function colorsChanged() {
      if (settings.design && !refreshing) scheduleUpdate();
    }
    observe(CONTROLLER, "_updateViewColors", colorsChanged);
    observe(CONTROLLER, "setTitleContentStyle:", colorsChanged);
    observe(CONTROLLER, "setTimeGlassInterfaceStyle:", colorsChanged);
    observe(TIME, "setPrimaryTextColor:", colorsChanged);
    observe(CONTROLLER, "viewDidAppear:", handoffChanged);
    observe(TIME, "didMoveToWindow", handoffChanged);
    for (const [name, group] of cardViews) {
      observe(name, "didMoveToWindow", card => {
        trackCard(card, group);
        handoffChanged();
      });
    }
    // A Live Activity may be the first item, above all short-look cards.
    // Use only the position of its loaded view; never request its contents.
    const trackActivity = vc => {
      const view = read(vc, "viewIfLoaded");
      if (view) trackCard(view, activities);
      motionChanged();
    };
    observe(ACTIVITY, "viewDidMoveToWindow:shouldAppearOrDisappear:", trackActivity);
    observe(ACTIVITY, "viewDidAppear:", trackActivity);
    observe(ACTIVITY, "viewDidLayoutSubviews", trackActivity);
    observe(ACTIVITY, "viewDidDisappear:", vc => {
      const view = read(vc, "viewIfLoaded");
      if (view) activities.delete(view.hash());
      motionChanged();
    });
    if (!observe(DISPLAY, "layoutSubviews", motionChanged)) {
      observe(CONTROLLER, "viewDidLayoutSubviews", motionChanged);
    }
    function compactChanged() {
      motionChanged();
      // A single transition request can outlast the first delayed pass.
      if (settling) changedDuringSettle = true;
    }
    if (!observe(CONTROLLER, "setShowsCompactTime:animated:", compactChanged)) {
      observe(CONTROLLER, "setShowsCompactTime:", compactChanged);
    }
    // Cover Sheet and the notification list can receive different parts
    // of the gesture. Only observe supported list delegates, never all
    // UIScrollViews in SpringBoard.
    const list = "NCNotificationStructuredListViewController";
    for (const delegate of ["CSCombinedListViewController", "NCNotificationMasterList", list]) {
      observe(delegate, "scrollViewDidScroll:", listMoved);
      observe(delegate, "scrollViewDidEndDragging:willDecelerate:", handoffChanged);
      observe(delegate, "scrollViewDidEndDecelerating:", handoffChanged);
      observe(delegate, "scrollViewDidEndScrollingAnimation:", handoffChanged);
    }
    observe(list, "notificationMasterList:scrollViewDidScroll:", listMoved);
  }

  // An adaptive height change can replace just the font, after layout.
  // Save iOS's latest font for the switch-off path and avoid a stock flash.
  function keepFace(time) {
    const old = owned.get(time.hash());
    if (!old || !old.font || !equal(old.label, read(time, "textLabel"))) return;
    const current = read(old.label, "font");
    if (current && !equal(current, old.font)) {
      old.original = current;
      old.label.setFont_(old.font);
    }
  }

  if (!cls(TIME) || !hook(TIME, "layoutSubviews", (time, orig) => {
    try { prepareLayout(time); }
    catch (error) { warnOnce("Could not prepare a previous clock layout: " + error); }
    orig();
    update(time);
  })) {
    log("No compatible Lock Screen time view found on iOS " + device.system + ".");
    return;
  }
  start();
  installEditorHooks();
  installMotionHooks();
  // Some layouts update the display date without animating the text label.
  observe(TIME, "setDate:", () => {
    if (settings.design || settings.font === "Georgia-Bold") motionChanged();
  });
  observe(TIME, "_updateCurrentFont", time => {
    if (!settings.font) return;
    keepFace(time);
    motionChanged();
  });
  if (cls(TIME).instancesRespondToSelector_("_updateTimeString")) {
    hook(TIME, "_updateTimeString", (time, orig) => {
      // Avoid mixing a native-height outgoing digit with the stretched
      // replacement. Limit the change to this clock's text transaction.
      let paused = null;
      try {
        const old = settings.font && owned.get(time.hash());
        const label = old && old.font && old.label;
        if (label && equal(label, read(time, "textLabel")) && has(label, "setAnimatesChanges:") &&
            read(label, "animatesChanges")) {
          label.setAnimatesChanges_(false);
          paused = label;
        }
      } catch (error) {
        warnOnce("Could not pause the clock animation: " + error);
      }
      try {
        orig();
        if (settings.font) keepFace(time);
      } finally {
        if (paused) paused.setAnimatesChanges_(true);
      }
      if (settings.design) update(time);
      if (settings.font || settings.design) {
        time.setNeedsLayout();
        motionChanged();
      }
    });
  }
  onPrefs(() => {
    prefsChanged = true;
    scheduleUpdate();
  });
  onSwitch(on => {
    enabled = on;
    generation++;
    settling = changedDuringSettle = false;
    queued = false;
    prefsChanged = false;
    if (on) start();
    else {
      for (const key of Array.from(clocks.keys())) forget(key);
      fonts.clear();
      cards.clear();
      activities.clear();
    }
  });
})();
