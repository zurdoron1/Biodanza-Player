# נגן ויונסיה: דוח בדיקת מאמץ ובדיקת קוד

- מאגר: https://github.com/zurdoron1/Biodanza-Player
- גרסה שנבדקה: `8f33d917b1a8c80eee3529b5736edb083a369fb4`
- תאריך: 28 בדצמבר 2026
- קבצים עיקריים: `docs/index.html` (הנגן), `docs/sw.js` (עבודה ללא אינטרנט ושיתוף), `android/app/src/main/java/net/biodanza/vivencia/MainActivity.java` (אפליקציית אנדרואיד).
- מספרי השורות בדוח מתייחסים לגרסה שנבדקה.

## בקשה למי שמשפר את האפליקציה

תקן את התקלות המפורטות בדוח לפי סדר החומרה, והוסף בדיקות רגרסיה. שמור על הנתונים הקיימים של המשתמשים בטלפון, על ייבוא קובצי `.bmpv` קיימים, על ניגון כשהמסך כבוי ועל עבודה ללא אינטרנט. התקלות עדיין לא תוקנו.

## סביבת הבדיקה

הבדיקות רצו מול שרת מקומי ב־Chrome אוטומטי עם Playwright, במסך בגודל 390×844, עם קובצי שמע WAV מדומים ופרופיל דפדפן נפרד. רוב הבדיקות רצו פעם אחת. סקריפטי הבדיקה המקוריים מצורפים בסוף הקובץ.

## תקלות ששוחזרו בבדיקות

### 1. חומרה גבוהה: אובדן ויונסיות בייבוא מקביל

- **שחזור:** לקרוא פעמיים ברצף ל־`window.__nativeIncoming`, בלי להמתין בין הקריאות, עם שני קבצי `.bmpv` שונים. זו הפונקציה שמקבלת קבצים מאפליקציית האנדרואיד.
- **תוצאה:** הופיעה הודעת שמירה מוצלחת עבור שני הקבצים, אבל רק אחד נשמר. בחמישה קבצים מקבילים נשארו שניים.
- **מיקום:** `docs/index.html`, שורות 124–151 (`importFile`), במיוחד שורה 131: `const id='v'+Date.now();`, וכן שורה 252 (`__nativeIncoming`).
- **סיבה:** המזהה נקבע לפי השעה באלפיות שנייה, וייבואים מקבילים אינם נכנסים לתור. ייבואים שמתחילים באותה אלפית שנייה דורסים זה את זה.
- **הצעה לתיקון:** ליצור תור לכל מסלולי הייבוא (בורר קבצים, אנדרואיד ושיתוף בדפדפן), ולהשתמש במזהה ייחודי. אם משנים את מבנה המזהה, לעדכן גם את `cleanup()` בשורות 257–267, שמזהה מזהים לפי התבנית `/^v\d+$/` ומחלץ מהם זמן.
- **בדיקת קבלה:** שני קבצים שונים או יותר, שנמסרים במקביל, נשמרים כולם עם קובצי השמע הנכונים. גם מסירה מקבילה של אותו קובץ צריכה לזהות כפילות.
- ייבוא של עשרה קבצים יחד דרך בורר הקבצים שמר את כל העשרה.

### 2. חומרה בינונית: ניגון מתחיל אחרי חזרה למסך הבית

- **שחזור:** ללחוץ על שיר ולחזור מיד למסך הבית, לפני שהשמע נטען.
- **תוצאה:** השיר התחיל להתנגן במסך הבית כשהנגן מוסתר, בחמש מתוך חמש פעמים.
- **מיקום:** `select()` בשורות 201–206, `home()` בשורות 169–178.

### 3. חומרה בינונית: שיר קודם מתנגן כשנבחרה שורה ללא שמע

- **שחזור:** ללחוץ על שיר ומיד לבחור שורה שאין לה קובץ שמע.
- **תוצאה:** השיר הראשון התחיל להתנגן, אף שהשורה ללא השמע הייתה מסומנת.
- **מיקום:** `select()` בשורות 201–206. כשאין `x.audio`, הפונקציה חוזרת בלי לנקות את מקור השמע הקודם.

תקלות 2 ו־3 שוחזרו בלחיצות מהירות מאוד דרך סקריפט. בלחיצות הרגילות של כלי הבדיקה, שהיו איטיות יותר, הן לא הופיעו.

- **הצעה לתיקון תקלות 2 ו־3:** להוסיף מונה או מזהה לכל פעולת בחירה. להגדיל אותו בכל בחירה ובחזרה למסך הבית, ולבדוק אחרי כל `await` ב־`select()` אם הפעולה עדיין תקפה. לבדוק גם כשההבטחה של `au.play()` מסתיימת. כשבוחרים שורה ללא שמע או חוזרים למסך הבית, לנקות את מקור השמע ולשחרר את כתובת ה־Blob.
- **בדיקת קבלה:** אחרי חזרה למסך הבית או בחירת שורה ללא שמע, שום שיר קודם אינו מתחיל להתנגן.

### 4. חומרה בינונית: עצירה של שיר חוזר מתחילה אותו מחדש

- **שחזור:** לנגן שיר עם `loop: true` וללחוץ על כפתור העצירה בדעיכה.
- **תוצאה:** הקול נחלש במשך ארבע שניות, ואז השיר התחיל שוב.
- **מיקום:** שורות 212–217 (`fadeOut`), 218 (`afterEnd`) ו־236 (`bStop`). בסיום כל דעיכה נקראת `afterEnd()`.
- **הצעה לתיקון:** להבדיל בין עצירה ידנית לבין סיום אוטומטי של שיר. עצירה ידנית צריכה לעצור את הניגון.
- בשיר רגיל, עצירה ידנית עצרה את הניגון והעבירה את הבחירה לשורה הבאה בלי לנגן אותה. כדאי להחליט אם לשמור על ההתנהגות הזו.

### 5. חומרה נמוכה: שגיאת JavaScript בחזרה למסך הבית בזמן ניגון

- **שחזור:** לנגן שיר, לחזור למסך הבית ולאשר את העצירה.
- **תוצאה:** הניגון נעצר, אבל בכל עשר החזרות הופיעה השגיאה `TypeError: Cannot read properties of null (reading 'doc')`.
- **מיקום:** `home()` בשורה 169 מאפס את `cur` אך משאיר את `pos`. אירוע `timeupdate` בשורה 223 קורא ל־`tick()` בשורה 219, שקוראת ל־`itemOf()`.
- **הצעה לתיקון:** לאפס את `pos` בחזרה למסך הבית, ולבדוק ב־`tick()` ובאירועי השמע שקיימת ויונסיה פתוחה.

### 6. חומרה נמוכה: כשל בשמירת קובץ מפוצל מוחק את החלקים

- **שחזור:** לייבא קובץ בשלושה חלקים ולדמות מחסור במקום אחסון בזמן שמירת השירים.
- **תוצאה:** הופיעה הודעה מתאימה, הנתונים הקיימים נשארו שלמים, אבל כל החלקים הזמניים נמחקו. המשתמש צריך לשלוח שוב את כל החלקים.
- **מיקום:** שורות 96–101. `importFile()` מטפל בשגיאת השמירה בעצמו ואינו מחזיר ערך שמציין כישלון, ולכן החלקים נמחקים גם לאחר כישלון.
- **הצעה לתיקון:** להחזיר מ־`importFile()` את תוצאת הייבוא ולמחוק את החלקים רק לאחר הצלחה, או לאחר שהמשתמש בחר להשאיר ויונסיה קיימת.

### 7. חומרה נמוכה: הודעת ההמתנה לחלקים נעלמת לאחר טעינה מחדש

- **שחזור:** לייבא חלק אחד מקובץ מפוצל ולטעון מחדש את האפליקציה.
- **תוצאה:** החלק נשאר שמור, אבל הודעת ההמתנה לא הוצגה. ייבוא שאר החלקים השלים את הויונסיה בהצלחה.
- **מיקום:** `showWait()` בשורות 103–106 ואתחול האפליקציה בשורה 269.
- **הצעה לתיקון:** לשחזר את הודעת ההמתנה מתוך מאגר `parts` בעת הפתיחה.

## מדידות ביצועים

| תרחיש | זמן ייבוא | פתיחה מחדש | מעבר ללשונית ההזמנות | מעבר ללשונית השירים |
|---|---:|---:|---:|---:|
| 20 שירים, 4.6MB | 98ms | 26ms | 32ms | 31ms |
| 100 שירים, 22.9MB | 364ms | 29ms | 56ms | 35ms |
| 500 שירים, 114.7MB | 1360ms | 100ms | 121ms | 54ms |
| 10 שירים, 150MB | 378ms | 33ms | 18ms | 33ms |
| 500 שירים, האטת מעבד פי 4 | 3107ms | 192ms | 369ms | 280ms |

- זמן הייבוא נמדד עד להופעת הודעת ההצלחה. זמני התצוגה כוללים המתנה לשני פריימים של הדפדפן.
- בויונסיה של 500 שירים היו כ־5,228 רכיבי DOM. כל בחירה של שיר בונה מחדש את כל הרשימה.
- בייבוא הקובץ של 150MB, צריכת הזיכרון הכוללת של תהליכי Chrome עלתה מכ־749MB לשיא של כ־839MB, וירדה לכ־760MB אחרי הייבוא. זו מדידה של כל תהליכי הדפדפן, כולל זיכרון שעשוי להיספר יותר מפעם אחת.
- הקובץ הגדול הכיל בעיקר נתוני ריפוד של אפסים, ולכן ייתכן שהאחסון שלו מהיר יותר מאחסון של מוזיקה אמיתית.

## כל התרחישים שנבדקו

| תרחיש | תוצאה |
|---|---|
| ייבוא, פתיחה והחלפת לשוניות בויונסיות של 20, 100 ו־500 שירים | עבר |
| ייבוא קובץ של 150MB וניגון שלו | עבר |
| שמירת 50 ויונסיות, טעינה מחדש, פתיחת האחרונה ומחיקה | עבר. כל 50 נשמרו; טעינה מחדש לקחה 100ms; מחיקה הסירה גם את השמע |
| בחירת עשרה קבצים יחד בבורר הקבצים | עבר |
| מסירה מקבילה של קבצים דרך ממשק האנדרואיד | נכשל, תקלה 1 |
| שלושה חלקים בסדר 3, 1, 2 | עבר. החלקים הזמניים נמחקו |
| טעינה מחדש בין חלקים | הייבוא הושלם, אבל הודעת ההמתנה נעלמה, תקלה 7 |
| קובץ של 150MB בשלושה חלקים | עבר. נבדקו גדלי השמע ותוכן דגימת השמע |
| ייבוא כפול: ביטול ואז החלפה | עבר. ביטול השאיר את הקיים, והחלפה השאירה עותק אחד |
| שינוי משך ניגון, טעינה מחדש והחלפת הויונסיה | עבר. השורה האחרונה שוחזרה והשינוי נשמר |
| מסירת קובץ דרך `window.__nativeIncoming` | עבר עבור קובץ יחיד |
| שיתוף קובץ דרך Service Worker | עבר |
| 200 מעברים בין שירים, עם השהיות והחלפות לשוניות | עבר. השמע תאם לשורה שנבחרה בכל נקודות הבדיקה |
| 200 מעברים מהירים בין שירים תקינים, ועוד מעברים במרווחים של 0–100ms | עבר. השיר הסופי תאם לבחירה |
| צריכת זיכרון במהלך 200 מעברים | נשארה כתובת Blob אחת פעילה. מספר רכיבי ה־DOM נשאר כ־528, וזיכרון ה־JavaScript עלה מ־2.13MB ל־2.34MB |
| חזרה למסך הבית בזמן טעינת שיר | נכשל, תקלה 2 |
| מעבר מהיר לשורה ללא שמע | נכשל בלחיצות מהירות מאוד, תקלה 3 |
| חזרה למסך הבית בזמן ניגון | הניגון נעצר, אבל הופיעה שגיאה, תקלה 5 |
| דעיכה אוטומטית, מעבר בין שירים מקושרים וחזרה על שיר | עבר |
| עצירה ידנית בדעיכה | עבר בשיר רגיל; נכשל בשיר חוזר, תקלה 4 |
| קובץ קטוע, קובץ פגום, קובץ ריק וקובץ מסוג אחר | עבר. הוצגה הודעה מתאימה והנתונים הקיימים לא השתנו |
| הדמיית מחסור באחסון בייבוא חדש ובהחלפת ויונסיה | עבר. הנתונים הקיימים נשארו, לא נשארו נתונים חלקיים, וניסיון חוזר הצליח |
| הדמיית מחסור באחסון בקובץ מפוצל | הנתונים הקיימים נשארו, אבל החלקים נמחקו, תקלה 6 |
| עבודה ללא אינטרנט | עבר. השרת המקומי כובה, והנגן נפתח, ניגן, עבר בין שירים וייבא קובץ חדש |

## הערות נוספות מקריאת הקוד

ההערות הבאות מבוססות על קריאת הקוד ולא שוחזרו בבדיקה נפרדת.

- **אנדרואיד, `MainActivity.java` שורות 100–113:** כל שיתוף מפעיל תהליכון חדש שמוחק את כל הקבצים בתיקיית `incoming`. שיתוף נוסף לפני שהדף סיים לקרוא את הקובץ הקודם עלול למחוק אותו. אם הדף עדיין לא נטען, `pending` שומר רק את השיתוף האחרון. מומלץ להשתמש בתור ובתיקייה נפרדת לכל שיתוף.
- **אנדרואיד, `MainActivity.java` שורה 46:** בדיקת הנתיב `startsWith(inbox.getCanonicalPath())` חסרה מפריד תיקיות בסופה. מומלץ להוסיף `File.separator`.
- **`docs/index.html` שורות 201–206:** ההמתנה ל־`loadedmetadata` יוצרת טיימר של שלוש שניות שאינו מבוטל, ומחליפה את המטפל הקודם של `au.onloadedmetadata`.
- **`docs/index.html` שורה 207:** כשל של הבטחת `play()` ישנה, למשל בגלל מעבר מהיר לשיר אחר, עלול להציג הודעה מיותרת.
- **`docs/index.html` שורות 136 ו־252:** כל שיר נקרא במלואו לזיכרון. באנדרואיד הקובץ כולו נקרא כ־Blob. כדאי למדוד צריכת זיכרון בטלפון עם קבצים גדולים.
- **`docs/index.html` שורות 187–195:** כל הרשימה נבנית מחדש בכל בחירת שיר. ברשימות גדולות אפשר לעדכן רק את השורה המסומנת.
- **`docs/sw.js`:** הקבצים נקראים קודם מהמטמון. בעת שינוי קובצי האפליקציה צריך לעדכן את שם המטמון כדי שהמשתמשים יקבלו את הגרסה החדשה.
- **`docs/index.html` שורות 256–269:** הניקוי רץ לפני הצגת המסך הראשון וקורא כל חלק שמור במלואו. אם יש חלקים גדולים רבים, הפתיחה עלולה להתעכב.

## מגבלות

הבדיקות לא רצו בטלפון אמיתי. ניגון כשהמסך כבוי, פקדי מסך הנעילה והקוד המקורי של אנדרואיד דורשים בדיקה בטלפון או באמולטור. מחסור באחסון נבדק באמצעות הדמיה של שגיאת `QuotaExceededError`. ניסיון להגביל את מכסת האחסון של הדפדפן דרך כלי המפתחים לא השפיע, ולכן אינו נחשב לבדיקה תקפה.

## הרצה חוזרת של הבדיקות

הסקריפטים נכתבו כבדיקות זמניות ומתעדים תוצאות; רובם אינם נכשלים אוטומטית כשמתגלה תקלה. הם תלויים בנתיבים `/workspace` ו־`/tmp/stress`, ב־Chrome בנתיב `/usr/local/bin/google-chrome` ובתיקייה `/opt/cursor/artifacts`.

```bash
mkdir -p /tmp/stress /opt/cursor/artifacts
cd /tmp/stress
# לשמור כאן את הסקריפטים מהנספח
npm init -y
npm install playwright-core
python3 gen.py
python3 mark.py
node server.js &
node imports.js
node library.js
node playback.js
node errors.js
node verify.js
```

`offline2.js` מכבה ומפעיל מחדש את השרת באמצעות tmux, ולכן מתאים רק לסביבה המקורית. כדי לחזור על בדיקת האופליין, יש לכבות את השרת אחרי שה־Service Worker נרשם ואחרי ייבוא ויונסיה, ואז לטעון מחדש את הדף.

## נספח: סקריפטי הבדיקה

### server.js

```javascript
const http=require('http'),fs=require('fs'),path=require('path');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
http.createServer((req,res)=>{
 const u=new URL(req.url,'http://localhost');
 let p=decodeURIComponent(u.pathname), root='/workspace/docs';
 if(p.startsWith('/__fixtures/')){root='/tmp/stress';p=p.slice('/__fixtures'.length);}
 if(p.endsWith('/'))p+='index.html';
 const f=path.join(root,p);
 if(!f.startsWith(root+'/')){res.writeHead(403);return res.end();}
 fs.stat(f,(e,s)=>{if(e||!s.isFile()){res.writeHead(404);return res.end();}
 res.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream','Content-Length':s.size,'Cache-Control':'no-cache'});
 fs.createReadStream(f).pipe(res);});
}).listen(8766,'127.0.0.1',()=>console.log('listening'));
```

### gen.py

```python
import json, struct, io, wave, os, math

def wav(seconds=30, rate=8000, freq=440):
    # 8-bit mono PCM keeps files small; append padding chunk for larger files
    period = bytes(int(128 + 30*math.sin(2*math.pi*freq*i/rate)) for i in range(rate))
    data = period * seconds
    b = io.BytesIO()
    with wave.open(b,'wb') as w:
        w.setnchannels(1); w.setsampwidth(1); w.setframerate(rate); w.writeframes(data)
    return b.getvalue()

short = wav(30)
open('/tmp/stress/short.wav','wb').write(short)

def make(path, name, n=1, audio=None, distinct=True, item_opts=None):
    audio = audio or short
    files=[]; items=[]; off=0
    for k in range(n):
        fid=f'a{k}'
        files.append(dict(id=fid,name=f'{name}-{k}.wav',size=len(audio),offset=off,type='audio/wav'))
        off += len(audio)
        it=dict(n=k+1,label=f'תרגיל {k+1}',name=f'שיר {k+1}',artist='בדיקה',dur=30,audio=fid,consigna='הזמנה לתנועה חופשית. '*5)
        if item_opts: it.update(item_opts(k))
        items.append(it)
    H=dict(doc=dict(name=name,date='2026-12-28',intro='פתיחה לבדיקה',items=items),files=files)
    h=json.dumps(H,ensure_ascii=False).encode()
    with open(path,'wb') as f:
        f.write(b'BMPV1'+struct.pack('<I',len(h))+h)
        for _ in range(n): f.write(audio)

for n in [20,100,500]:
    make(f'/tmp/stress/v{n}.bmpv',f'ויונסיה {n}',n)

# 150 MB: valid WAV with a JUNK chunk
target=15*1024*1024
large=short+b'JUNK'+struct.pack('<I',target-len(short)-8)+bytes(target-len(short)-8)
large=large[:4]+struct.pack('<I',len(large)-8)+large[8:]
make('/tmp/stress/large.bmpv','ויונסיה גדולה',10,large)
del large

make('/tmp/stress/split.bmpv','ויונסיה מפוצלת',6)
data=open('/tmp/stress/split.bmpv','rb').read()
cut=[0,len(data)//3,2*len(data)//3,len(data)]
for i in range(3):
    open(f'/tmp/stress/split.part{i+1}of3.bmpv','wb').write(data[cut[i]:cut[i+1]])
open('/tmp/stress/truncated.bmpv','wb').write(data[:-1000])
open('/tmp/stress/corrupt.bmpv','wb').write(b'BMPV1'+struct.pack('<I',20)+b'x'*40)
open('/tmp/stress/empty.bmpv','wb').write(b'')
open('/tmp/stress/wrong.bmpv','wb').write(b'not a vivencia file at all')

make('/tmp/stress/play.bmpv','ניגון',30)
make('/tmp/stress/fade.bmpv','דעיכה',5,item_opts=lambda k: ({'fadeAt':6,'linkNext':True} if k==0 else {'linkNext':True} if k==1 else {'loop':True} if k==2 else {}))
make('/tmp/stress/missing.bmpv','שורה ללא שמע',4,item_opts=lambda k: {'audio':None} if k==3 else {})
for p in sorted(os.listdir('/tmp/stress')):
 if p.endswith('.bmpv'): print(p,os.path.getsize('/tmp/stress/'+p))
```

### mark.py

```python
import json,struct

def make(path,name,n=1,opts=None):
 base=open('/tmp/stress/short.wav','rb').read()
 files=[];items=[];chunks=[];off=0
 for k in range(n):
  marker=f'{name}:{k+1}'.encode().rjust(24,b' ')
  a=base+b'JUNK'+struct.pack('<I',len(marker))+marker
  a=a[:4]+struct.pack('<I',len(a)-8)+a[8:]
  # ensure even size
  if len(a)%2:
   pass
  fid=f'a{k}'
  files.append(dict(id=fid,name=f'{name}-{k}.wav',size=len(a),offset=off,type='audio/wav'))
  chunks.append(a);off+=len(a)
  it=dict(n=k+1,label=f'תרגיל {k+1}',name=f'שיר {k+1}',artist='בדיקה',dur=30,audio=fid,consigna='הזמנה לתנועה חופשית.')
  if opts:it.update(opts(k))
  items.append(it)
 H=dict(doc=dict(name=name,date='2026-12-28',items=items),files=files)
 h=json.dumps(H,ensure_ascii=False).encode()
 with open('/tmp/stress/'+path,'wb') as f:
  f.write(b'BMPV1'+struct.pack('<I',len(h))+h)
  for a in chunks:f.write(a)
make('play.bmpv','Playback',30)
make('fade.bmpv','Fade',5,lambda k: {'fadeAt':6,'linkNext':True} if k==0 else {'linkNext':True} if k==1 else {'loop':True} if k==2 else {})
make('missing.bmpv','Missing',4,lambda k:{'audio':None} if k==3 else {})
make('errors.bmpv','Errors',5)
for i in range(50):make(f'lib{i:02}.bmpv',f'Library {i:02}',1)
for i in range(10):make(f'fast{i}.bmpv',f'Fast {i}',2)
```

### lib.js

```javascript
const {chromium}=require('/tmp/stress/node_modules/playwright-core');
const fs=require('fs');
const BASE='http://127.0.0.1:8766/';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

async function launch(opts={}){
 const browser=await chromium.launch({executablePath:'/usr/local/bin/google-chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,serviceWorkers:opts.sw?'allow':'block'});
 await context.addInitScript(()=>{
   const active=new Set(); const c=URL.createObjectURL.bind(URL),r=URL.revokeObjectURL.bind(URL);
   window.__urls={created:0,revoked:0,active:0};
   URL.createObjectURL=b=>{const u=c(b);active.add(u);window.__urls.created++;window.__urls.active=active.size;return u;};
   URL.revokeObjectURL=u=>{if(active.delete(u))window.__urls.revoked++;window.__urls.active=active.size;return r(u);};
   window.__long=[]; try{new PerformanceObserver(l=>{for(const e of l.getEntries())window.__long.push(Math.round(e.duration));}).observe({type:'longtask',buffered:true});}catch{}
   window.__toasts=[];
   document.addEventListener('DOMContentLoaded',()=>{const t=document.getElementById('toast');if(t)new MutationObserver(()=>{if(t.textContent)window.__toasts.push(t.textContent);}).observe(t,{childList:true,characterData:true,subtree:true});});
   // Fail audio writes when requested, to simulate a full device.
   window.__quotaAfter=null; let writes=0;
   const put=IDBObjectStore.prototype.put;
   IDBObjectStore.prototype.put=function(...args){
     if(window.__quotaAfter!==null && this.name==='audio'){
       writes++;
       if(writes>window.__quotaAfter) throw new DOMException('Simulated quota exceeded','QuotaExceededError');
     }
     return put.apply(this,args);
   };
   window.__setQuota=n=>{window.__quotaAfter=n;writes=0;};
 });
 const page=await context.newPage();
 page.setDefaultTimeout(15000);
 const errors=[];
 page.on('pageerror',e=>errors.push({type:'pageerror',message:String(e.stack||e)}));
 page.on('console',m=>{if(m.type()==='error')errors.push({type:'console',message:m.text()});});
 page.on('crash',()=>errors.push({type:'crash',message:'page crashed'}));
 const dialogs=[]; const state={accept:true};
 page.on('dialog',async d=>{dialogs.push({type:d.type(),message:d.message()}); if(state.accept)await d.accept(d.type()==='prompt'?state.prompt:undefined); else await d.dismiss();});
 const cdp=await context.newCDPSession(page);
 await page.goto(BASE);
 await page.waitForSelector('#fi',{state:'attached'});
 return {browser,context,page,errors,dialogs,state,cdp};
}

async function db(page){
 return page.evaluate(async()=>{
  const d=await new Promise((res,rej)=>{const r=indexedDB.open('bmpv',2);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
  const out={};
  for(const s of ['viv','audio','parts']){
   out[s]=await new Promise((res,rej)=>{const t=d.transaction(s,'readonly');const q=s==='viv'?t.objectStore(s).getAll():t.objectStore(s).getAllKeys();q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});
  }
  d.close();
  const ids=new Set(out.viv.map(v=>v.id));
  return {viv:out.viv.map(v=>({id:v.id,name:v.doc.name,items:v.doc.items.length,files:v.files.length,bytes:v.bytes,edits:v.edits})),audio:out.audio.length,parts:out.parts.length,orphans:out.audio.filter(k=>!ids.has(String(k).split('/')[0])).length};
 });
}
async function audioState(page){
 return page.evaluate(async()=>{
  const au=document.getElementById('au');
  let actual=null;
  if(au.src){
   try{
    const blob=await (await fetch(au.src)).blob();
    const d=await new Promise((res,rej)=>{const r=indexedDB.open('bmpv',2);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});
    const last=JSON.parse(localStorage.getItem('bmpvLast')||'null');
    const v=await new Promise(res=>{const q=d.transaction('viv').objectStore('viv').get(last?.id);q.onsuccess=()=>res(q.result);});
    if(v){
      const k=last.pos; const x=v.doc.items[k];
      if(x?.audio){
       const expected=await new Promise(res=>{const q=d.transaction('audio').objectStore('audio').get(v.id+'/'+x.audio);q.onsuccess=()=>res(q.result);});
       if(expected){
        // fixtures carry a unique trailing marker
        const a=new Uint8Array(await blob.slice(Math.max(0,blob.size-32)).arrayBuffer());
        const b=new Uint8Array(await expected.slice(Math.max(0,expected.size-32)).arrayBuffer());
        actual={size:blob.size,matchesSelected:blob.size===expected.size&&a.every((v,i)=>v===b[i]),marker:new TextDecoder().decode(a).replace(/\0/g,'')};
       }
      }
    }
    d.close();
   }catch(e){actual={error:String(e)};}
  }
  return {title:document.getElementById('title').textContent,selected:document.getElementById('pEx').textContent,song:document.getElementById('pSong').textContent,
   current:[...document.querySelectorAll('.line.cur,.inv.cur')].map(e=>e.dataset.k),paused:au.paused,time:+au.currentTime.toFixed(2),volume:+au.volume.toFixed(2),
   button:document.getElementById('bPlay').textContent,src:!!au.src,error:au.error?.message||null,urls:{...window.__urls},actual,last:localStorage.getItem('bmpvLast')};
 });
}
async function home(page){
 if(await page.locator('#back').isVisible()) await page.locator('#back').click();
 await page.waitForSelector('#fi',{state:'attached'});
}
async function importUI(page,files,timeout=120000){
 files=Array.isArray(files)?files:[files];
 await home(page);
 await page.evaluate(()=>{window.__toasts=[];window.__long=[];});
 const t=Date.now();
 await page.locator('#fi').setInputFiles(files.map(f=>'/tmp/stress/'+f));
 await page.waitForFunction(()=>window.__toasts.some(t=>/נשמרה|הוחלפה|הויונסיה שכבר|פגום|קטוע|לא קובץ|ריק|נכשלה|אין מספיק|התקבל חלק/.test(t)),null,{timeout,polling:20});
 const ms=Date.now()-t;
 await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const frameMs=Date.now()-t;
 return {ms,frameMs,toasts:await page.evaluate(()=>window.__toasts),longTasks:await page.evaluate(()=>window.__long)};
}
async function mem(env){
 try{await env.cdp.send('HeapProfiler.collectGarbage');}catch{}
 const m=await env.cdp.send('Runtime.getHeapUsage');
 const dom=await env.cdp.send('Memory.getDOMCounters');
 // Chrome renderer and browser RSS
 let rss=0;
 try{
  const {execSync}=require('child_process');
  const out=execSync("ps -eo rss=,args=").toString();
  for(const l of out.split('\n')) if(l.includes('/opt/google/chrome/chrome')||l.includes('/usr/local/bin/google-chrome')) rss+=parseInt(l.trim())||0;
 }catch{}
 return {heapMB:+(m.usedSize/1048576).toFixed(2),domNodes:dom.nodes,listeners:dom.jsEventListeners,chromeRSSMB:Math.round(rss/1024)};
}
function save(name,data){fs.writeFileSync('/tmp/stress/'+name+'.json',JSON.stringify(data,null,2));}
function log(...a){console.log(...a.map(x=>typeof x==='string'?x:JSON.stringify(x)));}
module.exports={launch,db,audioState,home,importUI,mem,save,log,sleep,BASE};
```

### imports.js

```javascript
const {launch,db,audioState,home,importUI,mem,save,log,sleep,BASE}=require('./lib');
const fs=require('fs');
async function timed(page,selector,check){
 return page.evaluate(async({selector,check})=>{
  const el=[...document.querySelectorAll(selector)].find(e=>!check||e.textContent.includes(check));
  if(!el)throw new Error('missing '+selector+' '+check);
  const t=performance.now();el.click();
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  return +(performance.now()-t).toFixed(1);
 },{selector,check});
}
(async()=>{
 const R={};save('imports',R);
 for(const f of ['v20.bmpv','v100.bmpv','v500.bmpv','large.bmpv']){
  const e=await launch();const p=e.page;
  try{
   const before=await mem(e);
   let imp;
   try{imp=await importUI(p,f);}catch(err){log('import error',f,String(err));throw err;}
   await p.waitForSelector('.line');
   const after=await mem(e);
   const inv=await timed(p,'[data-tab="inv"]');
   const songs=await timed(p,'[data-tab="songs"]');
   const back=await timed(p,'#back');await p.waitForSelector('.viv');
   const open=await timed(p,'.viv');
   const t=Date.now();await p.reload();await p.waitForSelector('.line');await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   const reload=Date.now()-t;
   await p.locator('.line').first().click();await sleep(700);
   const a=await audioState(p);
   const d=await db(p);
   R[f]={fileMB:+(fs.statSync('/tmp/stress/'+f).size/1048576).toFixed(1),imp,inv,songs,back,open,reload,before,after,db:d,audio:a,errors:e.errors};
   log(f,R[f]);
   if(f==='v500.bmpv')await p.screenshot({path:'/opt/cursor/artifacts/stress-500.png'});
  }catch(err){R[f]={error:String(err.stack||err),errors:e.errors,toast:await p.locator('#toast').textContent().catch(()=>null)};log(f,R[f]);}
  save('imports',R);await e.browser.close();
 }
})().catch(e=>{console.error(e);process.exit(1)});
```

### library.js

```javascript
const {launch,db,audioState,home,importUI,mem,save,log,sleep,BASE}=require('./lib');
const R={};
async function run(name,fn,opts){
 const e=await launch(opts);
 try{R[name]=await fn(e);R[name].errors=e.errors;}
 catch(err){R[name]={error:String(err.stack||err),errors:e.errors,db:await db(e.page).catch(()=>null)};}
 log(name,R[name]);save('library',R);await e.browser.close();
}
const frame=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
async function measure(p,selector,ready){
 return p.evaluate(async({selector,ready})=>{
  const t=performance.now();document.querySelector(selector).click();
  while(!eval(ready)){if(performance.now()-t>10000)throw new Error('timeout '+ready);await new Promise(r=>setTimeout(r,1));}
  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  return +(performance.now()-t).toFixed(1);
 },{selector,ready});
}
(async()=>{
await run('library',async e=>{
 const p=e.page,times=[];
 for(let i=0;i<50;i++){const r=await importUI(p,`lib${String(i).padStart(2,'0')}.bmpv`);times.push(r.ms);}
 const saved=await db(p);
 const back=await measure(p,'#back',"document.querySelectorAll('.viv').length===50");
 const open=await measure(p,'.viv',"document.querySelectorAll('.line').length===1");
 const t=Date.now();await p.reload();await p.waitForSelector('.line');await frame(p);const reload=Date.now()-t;
 const restored=await p.locator('#title').textContent();
 await home(p);
 const memory=await mem(e);
 const deletion=await measure(p,'.viv .del',"document.querySelectorAll('.viv').length===49");
 const afterDelete=await db(p);
 return {totalImportMs:times.reduce((a,b)=>a+b,0),avgImportMs:Math.round(times.reduce((a,b)=>a+b,0)/50),maxImportMs:Math.max(...times),savedCount:saved.viv.length,audio:saved.audio,back,open,reload,restored,memory,deletion,afterDelete:{count:afterDelete.viv.length,audio:afterDelete.audio,orphans:afterDelete.orphans}};
});
await run('batch',async e=>{
 const p=e.page;
 await p.locator('#fi').setInputFiles(Array.from({length:10},(_,i)=>`/tmp/stress/fast${i}.bmpv`));
 await p.waitForFunction(()=>window.__toasts.filter(t=>t.includes('נשמרה')).length>=10,null,{timeout:15000}).catch(()=>{});
 await sleep(500);
 return {db:await db(p),toasts:await p.evaluate(()=>window.__toasts)};
});
await run('concurrentNative',async e=>{
 const p=e.page;
 await p.evaluate(async()=>{
   await Promise.all([0,1,2,3,4].map(i=>window.__nativeIncoming([{url:`/__fixtures/fast${i}.bmpv`,name:`fast${i}.bmpv`}])));
 });
 await sleep(500);
 return {db:await db(p),toasts:await p.evaluate(()=>window.__toasts),title:await p.locator('#title').textContent()};
});
await run('split',async e=>{
 const p=e.page,steps=[];
 for(const i of [3,1,2]){
   const r=await importUI(p,`split.part${i}of3.bmpv`);
   steps.push({part:i,ms:r.ms,toasts:r.toasts,db:await db(p),waiting:await p.locator('#partWait').allTextContents()});
 }
 await p.locator('.line').first().click();await sleep(500);
 const audio=await audioState(p);
 // duplicate import: cancel keeps existing, accept replaces
 await home(p);
 e.state.accept=false;
 const cancel=await importUI(p,'split.bmpv');const afterCancel=await db(p);
 e.state.accept=true;
 const replace=await importUI(p,'split.bmpv');const afterReplace=await db(p);
 return {steps,audio,cancel,afterCancel,replace,afterReplace,dialogs:e.dialogs};
});
await run('splitReload',async e=>{
 const p=e.page;
 await importUI(p,'split.part2of3.bmpv');
 await p.reload();await p.waitForSelector('#fi',{state:'attached'});
 const afterReload={db:await db(p),waiting:await p.locator('#partWait').count()};
 const r=await importUI(p,['split.part3of3.bmpv','split.part1of3.bmpv']);
 return {afterReload,r,db:await db(p)};
});
await run('largeSplitNative',async e=>{
 const p=e.page;
 const t=Date.now();
 await p.evaluate(async()=>{
   const b=await (await fetch('/__fixtures/large.bmpv')).blob();
   const n=3,size=Math.ceil(b.size/n);
   // Use the actual file input through DataTransfer.
   for(let i=n-1;i>=0;i--){
     const dt=new DataTransfer();
     dt.items.add(new File([b.slice(i*size,Math.min(b.size,(i+1)*size))],`large.part${i+1}of${n}.bmpv`));
     if(!document.getElementById('fi'))document.getElementById('back').click();
     while(!document.getElementById('fi'))await new Promise(r=>setTimeout(r,5));
     const input=document.getElementById('fi');input.files=dt.files;
     window.__toasts=[];
     input.dispatchEvent(new Event('change'));
     const start=performance.now();
     while(!window.__toasts.some(t=>/התקבל חלק|נשמרה|נכשלה|פגום|קטוע/.test(t))){
       if(performance.now()-start>60000)throw new Error('timeout');
       await new Promise(r=>setTimeout(r,10));
     }
   }
 });
 const ms=Date.now()-t;
 const integrity=await p.evaluate(async()=>{
   const d=await new Promise(res=>{const r=indexedDB.open('bmpv');r.onsuccess=()=>res(r.result);});
   const blobs=await new Promise(res=>{const q=d.transaction('audio').objectStore('audio').getAll();q.onsuccess=()=>res(q.result);});
   d.close();
   const base=new Uint8Array(await (await fetch('/__fixtures/short.wav')).arrayBuffer());
   let ok=true;
   for(const b of blobs){
    const a=new Uint8Array(await b.slice(44,base.length).arrayBuffer());
    if(b.size!==15*1048576||!a.every((v,i)=>v===base[44+i]))ok=false;
   }
   return {count:blobs.length,ok};
 });
 return {ms,db:await db(p),integrity,memory:await mem(e),toasts:await p.evaluate(()=>window.__toasts)};
});
await run('native',async e=>{
 const p=e.page;const t=Date.now();
 await p.evaluate(()=>window.__nativeIncoming([{url:'/__fixtures/play.bmpv',name:'play.bmpv'}]));
 return {ms:Date.now()-t,db:await db(p),title:await p.locator('#title').textContent(),lines:await p.locator('.line').count()};
});
await run('throttled',async e=>{
 const p=e.page;
 await e.cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
 const imp=await importUI(p,'v500.bmpv');
 const inv=await measure(p,'[data-tab="inv"]',"document.querySelectorAll('.inv').length===500");
 const songs=await measure(p,'[data-tab="songs"]',"document.querySelectorAll('.line').length===500");
 const back=await measure(p,'#back',"document.querySelectorAll('.viv').length===1");
 const open=await measure(p,'.viv',"document.querySelectorAll('.line').length===500");
 return {imp,inv,songs,back,open,memory:await mem(e)};
});
})().catch(e=>{console.error(e);process.exit(1)});
```

### playback.js

```javascript
const {launch,db,audioState,home,importUI,mem,save,log,sleep,BASE}=require('./lib');
const R={};
async function run(name,fn){
 const e=await launch();
 try{R[name]=await fn(e);R[name].errors=e.errors;}
 catch(err){R[name]={error:String(err.stack||err),errors:e.errors};}
 log(name,R[name]);save('playback',R);await e.browser.close();
}
const click=(p,k)=>p.evaluate(k=>document.querySelector(`.line[data-k="${k}"],.inv[data-k="${k}"]`)?.click(),k);
const snap=p=>p.evaluate(()=>{const a=document.getElementById('au');return {title:document.getElementById('title').textContent,selected:document.getElementById('pEx').textContent,paused:a.paused,time:+a.currentTime.toFixed(2),volume:+a.volume.toFixed(2),button:document.getElementById('bPlay').textContent,src:a.src,urls:{...window.__urls},media:navigator.mediaSession?.metadata?.title};});

(async()=>{
await run('settled200',async e=>{
 const p=e.page;await importUI(p,'play.bmpv');
 await click(p,0);await sleep(300);
 const initial=await mem(e);const checkpoints=[];let mismatches=[];
 const t=Date.now();
 for(let i=0;i<200;i++){
   await p.locator('#bNext').evaluate(b=>b.click());
   const k=(i+1)%30;
   if(k===0)await click(p,0);
   await sleep(30);
   if(i%10===9){
     await sleep(100);
     await p.locator('#bPlay').evaluate(b=>b.click());
     await p.locator('[data-tab="inv"]').evaluate(b=>b.click());
     await p.locator('[data-tab="songs"]').evaluate(b=>b.click());
     await p.locator('#bPlay').evaluate(b=>b.click());
   }
   if(i%50===49){
     await sleep(300);
     const a=await audioState(p);
     if(!a.actual?.matchesSelected)mismatches.push({i,a});
     checkpoints.push({i:i+1,selected:a.selected,paused:a.paused,matches:a.actual?.matchesSelected,urls:a.urls,mem:await mem(e)});
   }
 }
 return {ms:Date.now()-t,initial,checkpoints,mismatches};
});

await run('rapid',async e=>{
 const p=e.page;await importUI(p,'play.bmpv');
 const trials=[];
 for(let trial=0;trial<10;trial++){
   await click(p,0);await sleep(150);
   await p.evaluate(trial=>{
     for(let i=0;i<20;i++){
       const k=1+((i+trial)%28);
       document.querySelector(`.line[data-k="${k}"]`).click();
       if(i%5===4){
         document.querySelector('[data-tab="inv"]').click();
         document.querySelector('[data-tab="songs"]').click();
       }
     }
   },trial);
   await sleep(350);
   const a=await audioState(p);
   trials.push({trial,selected:a.selected,paused:a.paused,button:a.button,matches:a.actual?.matchesSelected,marker:a.actual?.marker,urls:a.urls});
 }
 return {trials,mismatches:trials.filter(t=>!t.matches).length,mem:await mem(e)};
});

await run('twoClicks',async e=>{
 const p=e.page;await importUI(p,'play.bmpv');
 const results=[];
 for(let i=0;i<10;i++){
   await p.evaluate(()=>{document.querySelector('.line[data-k="1"]').click();document.querySelector('.line[data-k="2"]').click();});
   await sleep(200);
   const a=await audioState(p);
   results.push({selected:a.selected,paused:a.paused,matches:a.actual?.matchesSelected,marker:a.actual?.marker,urls:a.urls});
 }
 await p.screenshot({path:'/opt/cursor/artifacts/stress-rapid.png'});
 return {results};
});

await run('leaveDuringLoad',async e=>{
 const p=e.page;await importUI(p,'play.bmpv');
 const out=[];
 for(let i=0;i<5;i++){
   if(!(await p.locator('.line').count()))await p.locator('.viv').first().click();
   await p.evaluate(()=>{document.querySelector('.line[data-k="0"]').click();document.getElementById('back').click();});
   await sleep(500);
   out.push(await snap(p));
   await p.evaluate(()=>document.getElementById('au').pause());
 }
 return {out};
});

await run('selectMissingDuringLoad',async e=>{
 const p=e.page;await importUI(p,'missing.bmpv');
 await p.evaluate(()=>{document.querySelector('.line[data-k="0"]').click();document.querySelector('.line[data-k="3"]').click();});
 await sleep(700);
 return {state:await audioState(p)};
});

await run('returnHome',async e=>{
 const p=e.page;await importUI(p,'play.bmpv');
 const out=[];
 for(let i=0;i<10;i++){
   if(!(await p.locator('.line').count()))await p.locator('.viv').first().click();
   await p.locator('.line[data-k="0"]').click();await sleep(500);
   await p.locator('#back').click();await p.waitForSelector('#fi',{state:'attached'});await sleep(200);
   out.push(await snap(p));
 }
 return {out};
});

await run('fadeAndAuto',async e=>{
 const p=e.page;await importUI(p,'fade.bmpv');
 await p.locator('.line[data-k="0"]').click();
 const timeline=[];const t=Date.now();
 while(Date.now()-t<7000){
   const s=await snap(p);delete s.src;delete s.title;delete s.media;
   timeline.push({t:Date.now()-t,...s});
   if(s.selected.startsWith('2'))break;
   await sleep(250);
 }
 await sleep(400);
 const second=await snap(p);
 // natural end of linked song 2 -> song 3, which loops
 await p.evaluate(()=>{const a=document.getElementById('au');a.currentTime=a.duration-.3;});
 await sleep(1200);const third=await snap(p);
 await p.evaluate(()=>{window.__oldSrc=document.getElementById('au').src;const a=document.getElementById('au');a.currentTime=a.duration-.3;});
 await sleep(1200);const loop=await snap(p);
 const loopChanged=await p.evaluate(()=>window.__oldSrc!==document.getElementById('au').src);
 // stop with fade
 await p.locator('#bStop').click();await sleep(1500);const stopping=await snap(p);
 await sleep(3000);const stopped=await snap(p);
 return {timeline,second,third,loop,loopChanged,stopping,stopped};
});

await run('trimAndRestore',async e=>{
 const p=e.page;await importUI(p,'play.bmpv');
 await p.locator('.line[data-k="4"]').click();await sleep(400);
 e.state.prompt='0:25';
 await p.locator('#pTime').dblclick();await sleep(300);
 const before=await db(p);
 await p.reload();await p.waitForSelector('.line.cur');await sleep(300);
 const restored=await snap(p);
 const replace=await importUI(p,'play.bmpv');
 return {before:before.viv[0].edits,restored,afterReplace:(await db(p)).viv[0].edits,replace:replace.toasts};
});
})().catch(e=>{console.error(e);process.exit(1)});
```

### errors.js

```javascript
const {launch,db,audioState,home,importUI,mem,save,log,sleep,BASE}=require('./lib');
const R={};
async function run(name,fn,opts){
 const e=await launch(opts);
 try{R[name]=await fn(e);R[name].errors=e.errors;}
 catch(err){R[name]={error:String(err.stack||err),errors:e.errors};}
 log(name,R[name]);save('errors',R);await e.browser.close();
}
async function fingerprint(p){
 return p.evaluate(async()=>{
  const d=await new Promise(res=>{const r=indexedDB.open('bmpv');r.onsuccess=()=>res(r.result);});
  const out={};
  for(const s of ['viv','audio','parts']){
   const rows=await new Promise(res=>{
    const rows=[];const q=d.transaction(s).objectStore(s).openCursor();
    q.onsuccess=()=>{const c=q.result;if(c){rows.push([c.key,c.value]);c.continue();}else res(rows);};
   });
   out[s]=[];
   for(const [k,v] of rows){
    if(v instanceof Blob){
      const h=await crypto.subtle.digest('SHA-256',await v.arrayBuffer());
      out[s].push([k,[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('')]);
    }else out[s].push([k,v instanceof Object && v.b ? {n:v.n,size:v.b.size}:v]);
   }
  }
  d.close();return JSON.stringify(out);
 });
}
(async()=>{
await run('invalid',async e=>{
 const p=e.page;await importUI(p,'play.bmpv');
 const before=await fingerprint(p),out=[];
 for(const f of ['truncated.bmpv','corrupt.bmpv','empty.bmpv','wrong.bmpv']){
   const r=await importUI(p,f);
   out.push({f,toasts:r.toasts,unchanged:before===await fingerprint(p),db:await db(p).then(d=>({viv:d.viv.length,audio:d.audio,parts:d.parts,orphans:d.orphans}))});
 }
 return {out};
});
await run('quota',async e=>{
 const p=e.page;await importUI(p,'play.bmpv');
 const before=await fingerprint(p),out=[];
 for(const f of ['errors.bmpv','play.bmpv']){
   await home(p);
   await p.evaluate(()=>window.__setQuota(2));
   const r=await importUI(p,f);
   out.push({f,toasts:r.toasts,unchanged:before===await fingerprint(p),progress:await p.locator('.prog').count(),db:await db(p).then(d=>({viv:d.viv.length,audio:d.audio,parts:d.parts,orphans:d.orphans}))});
   await p.evaluate(()=>window.__setQuota(null));
 }
 const retry=await importUI(p,'errors.bmpv');
 await p.locator('.line').first().click();await sleep(400);
 return {out,retry:retry.toasts,afterRetry:await db(p),audio:await audioState(p)};
});
await run('splitQuota',async e=>{
 const p=e.page;await importUI(p,'play.bmpv');await home(p);
 await p.evaluate(()=>window.__setQuota(2));
 const r=await importUI(p,['split.part1of3.bmpv','split.part2of3.bmpv','split.part3of3.bmpv']);
 const failed=await db(p);
 await p.evaluate(()=>window.__setQuota(null));
 const retry=await importUI(p,'split.part1of3.bmpv');
 return {failedToasts:r.toasts,failed:{viv:failed.viv.length,audio:failed.audio,parts:failed.parts,orphans:failed.orphans},retry:retry.toasts,after:await db(p)};
});
await run('browserQuota',async e=>{
 const p=e.page;await importUI(p,'play.bmpv');
 const before=await fingerprint(p);
 await home(p);
 let override;
 try{
   await e.cdp.send('Storage.overrideQuotaForOrigin',{origin:BASE.slice(0,-1),quotaSize:1024*1024});
   override=await p.evaluate(async()=>{const s=await navigator.storage.estimate();return {usage:s.usage,quota:s.quota};});
 }catch(err){return {unsupported:String(err)};}
 let r;
 try{r=await importUI(p,'v20.bmpv',15000);}catch(err){r={error:String(err),toasts:await p.evaluate(()=>window.__toasts)};}
 const d=await db(p);
 const unchanged=before===await fingerprint(p);
 await e.cdp.send('Storage.overrideQuotaForOrigin',{origin:BASE.slice(0,-1)});
 return {override,r,unchanged,db:d};
});
await run('offline',async e=>{
 const p=e.page;
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await p.reload();await p.waitForSelector('#fi',{state:'attached'});
 const controlled=await p.evaluate(()=>!!navigator.serviceWorker.controller);
 await importUI(p,'play.bmpv');
 await p.locator('.line[data-k="2"]').click();await sleep(400);
 await e.context.setOffline(true);
 let networkBlocked=false;
 try{networkBlocked=await p.evaluate(async()=>{try{await fetch('/__not_cached_'+Date.now(),{cache:'no-store'});return false;}catch{return true;}});}catch{}
 const t=Date.now();await p.reload();await p.waitForSelector('.line');const reload=Date.now()-t;
 const restored=await audioState(p);
 await p.locator('#bPlay').click();await sleep(700);
 const playing=await audioState(p);
 await p.locator('#bNext').click();await sleep(500);
 const next=await audioState(p);
 await p.locator('[data-tab="inv"]').click();
 const invitations=await p.locator('.inv').count();
 const imported=await importUI(p,'errors.bmpv');
 await p.locator('.line').first().click();await sleep(500);
 const importedAudio=await audioState(p);
 await p.screenshot({path:'/opt/cursor/artifacts/stress-offline.png'});
 const cache=await p.evaluate(async()=>{const out={};for(const k of await caches.keys())out[k]=(await (await caches.open(k)).keys()).map(r=>new URL(r.url).pathname);return out;});
 return {controlled,networkBlocked,reload,restored,playing,next,invitations,imported:imported.toasts,importedAudio,cache};
},{sw:true});
await run('webShare',async e=>{
 const p=e.page;
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await p.reload();await p.waitForSelector('#fi',{state:'attached'});
 await p.evaluate(async()=>{
   const b=await (await fetch('/__fixtures/fast0.bmpv')).blob();
   const form=document.createElement('form');form.method='POST';form.action='./share';form.enctype='multipart/form-data';
   const input=document.createElement('input');input.type='file';input.name='files';
   const dt=new DataTransfer();dt.items.add(new File([b],'fast0.bmpv'));input.files=dt.files;
   form.append(input);document.body.append(form);form.submit();
 });
 await p.waitForSelector('.line');
 return {db:await db(p),title:await p.locator('#title').textContent()};
},{sw:true});
})().catch(err=>{console.error(err);process.exit(1)});
```

### verify.js

```javascript
const {launch,db,audioState,home,importUI,mem,save,log,sleep,BASE}=require('./lib');
const R={};
async function run(name,fn,opts){
 const e=await launch(opts);
 try{R[name]=await fn(e);R[name].errors=[...new Set(e.errors.map(x=>x.message.split('\n')[0]))];}
 catch(err){R[name]={error:String(err.stack||err),errors:e.errors};}
 log(name,R[name]);save('verify',R);await e.browser.close();
}
(async()=>{
await run('concurrentRepeat',async e=>{
 const p=e.page,out=[];
 for(let trial=0;trial<3;trial++){
  await p.evaluate(async trial=>{
   await Promise.all([0,1].map(async i=>{
    // distinct files per trial
   }));
  },trial);
 }
 // Use two files only, matching a realistic pair of consecutive shares.
 await p.evaluate(async()=>{
   const a=window.__nativeIncoming([{url:'/__fixtures/fast0.bmpv',name:'fast0.bmpv'}]);
   const b=window.__nativeIncoming([{url:'/__fixtures/fast1.bmpv',name:'fast1.bmpv'}]);
   await Promise.all([a,b]);
 });
 return {db:await db(p),toasts:await p.evaluate(()=>window.__toasts)};
});
await run('staggered',async e=>{
 const p=e.page;await importUI(p,'large.bmpv');
 const out=[];
 for(const delay of [0,1,2,5,10,20,50,100]){
   await p.evaluate(async delay=>{
     document.querySelector('.line[data-k="0"]').click();
     await new Promise(r=>setTimeout(r,delay));
     document.querySelector('.line[data-k="1"]').click();
   },delay);
   await sleep(400);
   const a=await audioState(p);
   out.push({delay,selected:a.selected,paused:a.paused,matches:a.actual?.matchesSelected,button:a.button,urls:a.urls});
 }
 return {out};
});
await run('staggeredMarked',async e=>{
 const p=e.page;await importUI(p,'play.bmpv');
 const out=[];
 for(const delay of [0,1,2,3,5,8,10,15,20,30,50,100]){
   await p.evaluate(async delay=>{
     document.querySelector('.line[data-k="0"]').click();
     await new Promise(r=>setTimeout(r,delay));
     document.querySelector('.line[data-k="1"]').click();
   },delay);
   await sleep(300);
   const a=await audioState(p);
   out.push({delay,selected:a.selected,paused:a.paused,matches:a.actual?.matchesSelected,marker:a.actual?.marker.trim(),button:a.button});
 }
 return {out};
});
await run('userInteraction',async e=>{
 const p=e.page;await importUI(p,'missing.bmpv');
 await p.locator('.line[data-k="0"]').click();
 await p.locator('.line[data-k="3"]').click();
 await sleep(700);
 const missing=await audioState(p);
 await p.screenshot({path:'/opt/cursor/artifacts/stress-missing-audio.png'});
 await p.locator('.line[data-k="1"]').click();
 await p.locator('#back').click();
 await sleep(700);
 const back=await p.evaluate(()=>({title:document.title,heading:document.getElementById('title').textContent,paused:document.getElementById('au').paused,time:document.getElementById('au').currentTime,paneHidden:document.getElementById('pane').hidden}));
 await p.screenshot({path:'/opt/cursor/artifacts/stress-back-during-load.png'});
 return {missing,back};
});
await run('stop',async e=>{
 const p=e.page;await importUI(p,'play.bmpv');
 await p.locator('.line[data-k="0"]').click();await sleep(400);
 await p.locator('#bStop').click();await sleep(2000);
 const mid=await audioState(p);
 await sleep(2500);const end=await audioState(p);
 return {mid:{selected:mid.selected,paused:mid.paused,volume:mid.volume},end:{selected:end.selected,paused:end.paused,volume:end.volume}};
});
await run('offlineCheck',async e=>{
 const p=e.page;
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
 await p.reload();await p.waitForSelector('#fi',{state:'attached'});
 await importUI(p,'play.bmpv');
 await e.context.setOffline(true);
 const check=await p.evaluate(async()=>{
   let external;
   try{await fetch('http://127.0.0.1:8765/',{mode:'no-cors'});external='reachable';}catch(err){external='blocked: '+err.message;}
   return {onLine:navigator.onLine,external};
 });
 await p.reload();await p.waitForSelector('.line');
 await p.locator('.line').first().click();await sleep(500);
 return {check,audio:await audioState(p)};
},{sw:true});
await run('memory',async e=>{
 const p=e.page;
 const {execSync}=require('child_process');
 const sample=()=>{
   let rss=0;
   for(const l of execSync('ps -eo rss=,args=').toString().split('\n'))
     if(l.includes('/opt/google/chrome/chrome')||l.includes('/usr/local/bin/google-chrome'))rss+=parseInt(l.trim())||0;
   return Math.round(rss/1024);
 };
 const before=await mem(e);let peak=sample();
 const timer=setInterval(()=>{peak=Math.max(peak,sample());},50);
 const imp=await importUI(p,'large.bmpv');
 clearInterval(timer);
 await sleep(500);const after=await mem(e);
 return {before,peakChromeRSSMB:peak,after,imp};
});
})().catch(e=>{console.error(e);process.exit(1)});
```

### offline2.js

```javascript
const {launch,db,audioState,home,importUI,save,log,sleep}=require('./lib');
const {execSync}=require('child_process');
(async()=>{
 const e=await launch({sw:true});const p=e.page;let stopped=false;
 try{
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await p.reload();await p.waitForSelector('#fi',{state:'attached'});
  await importUI(p,'play.bmpv');
  await p.locator('.line[data-k="2"]').click();await sleep(400);
  tmuxStop();stopped=true;
  await e.context.setOffline(true);
  const check=await p.evaluate(async()=>{try{const r=await fetch('/__uncached_'+Date.now());return {status:r.status};}catch(err){return {error:String(err)}}});
  const t=Date.now();await p.reload();await p.waitForSelector('.line');const reload=Date.now()-t;
  await p.locator('#bPlay').click();await sleep(600);
  const play=await audioState(p);
  await p.locator('#bNext').click();await sleep(500);
  const next=await audioState(p);
  const imported=await importUI(p,'errors.bmpv');
  await p.locator('.line').first().click();await sleep(500);
  const imp=await audioState(p);
  const r={check,reload,play:{selected:play.selected,paused:play.paused,matches:play.actual?.matchesSelected},next:{selected:next.selected,paused:next.paused,matches:next.actual?.matchesSelected},imported:imported.toasts,importedAudio:{selected:imp.selected,paused:imp.paused,matches:imp.actual?.matchesSelected},errors:[...new Set(e.errors.map(x=>x.message.split('\n')[0]))]};
  save('offline2',r);log(r);
 }finally{
   if(stopped)execSync('tmux -f /exec-daemon/tmux.portal.conf new-session -d -s stress-test-fixtures -c /tmp/stress -- node server.js');
   await e.browser.close();
 }
 function tmuxStop(){execSync('tmux -f /exec-daemon/tmux.portal.conf kill-session -t stress-test-fixtures');}
})().catch(e=>{console.error(e);process.exit(1)});
```
