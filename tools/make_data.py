#!/usr/bin/env python3
"""კურსების საწყისი ბაზის გენერატორი: data/courses.json და data/courses.js.

kind = "platform" -> რეალური პლატფორმის (Khan Academy) კურსის გვერდი;
kind = "demo"     -> ნიმუშის ჩანაწერი, რომელიც უნდა ჩანაცვლდეს რეალური ქართულენოვანი რესურსით.
rating ყველგან საწყისი (ექსპერტული) შეფასებაა და მასწავლებლის მიერ უნდა დაზუსტდეს.
"""
import json, random, pathlib
random.seed(2026)
ROOT = pathlib.Path(__file__).resolve().parent.parent

TOPICS = {
 "num":"რიცხვები და მოქმედებები","frac":"წილადები","dec":"ათწილადები და პროცენტი",
 "eq":"განტოლებები და უტოლობები","alg":"ალგებრული გამოსახულებები","geo":"გეომეტრია",
 "func":"ფუნქციები და გრაფიკები","stat":"ალბათობა და სტატისტიკა","word":"ტექსტური ამოცანები",
 "trig":"ტრიგონომეტრია","calc":"წარმოებული და ინტეგრალი","olymp":"ოლიმპიადური ამოცანები","meas":"გაზომვები"}
FORMATS = {"video":"ვიდეო","practice":"ამოცანები","test":"ტესტები","game":"თამაში"}
GOALS = {"reinforce":"ცოდნის გამყარება","exam":"გამოცდისთვის მომზადება","advance":"გაღრმავება"}
LEVELS = {1:"საბაზისო",2:"საშუალო",3:"გაღრმავებული"}

courses = []
def add(**kw):
    kw["id"] = f"c{len(courses)+1:03d}"
    courses.append(kw)

# ---- რეალური პლატფორმა: Khan Academy (კურსის დონის გვერდები) ----
KA = "https://www.khanacademy.org/math/"
ka = [
 ("Early math (ადრეული მათემატიკა)","early-math",1,2,1,["num","meas","geo"],["video","practice","game"],["reinforce"],4.5),
 ("1st grade math (1-ლი კლასი)","cc-1st-grade-math",1,1,1,["num","meas","geo"],["video","practice"],["reinforce"],4.6),
 ("2nd grade math (მე-2 კლასი)","cc-2nd-grade-math",2,2,1,["num","meas","geo"],["video","practice"],["reinforce"],4.6),
 ("3rd grade math (მე-3 კლასი)","cc-third-grade-math",3,3,1,["num","frac","geo","meas"],["video","practice"],["reinforce"],4.6),
 ("4th grade math (მე-4 კლასი)","cc-fourth-grade-math",4,4,1,["num","frac","geo","meas"],["video","practice"],["reinforce"],4.6),
 ("5th grade math (მე-5 კლასი)","cc-fifth-grade-math",5,5,2,["dec","frac","geo","meas"],["video","practice"],["reinforce"],4.6),
 ("6th grade math (მე-6 კლასი)","cc-sixth-grade-math",6,6,2,["num","eq","stat","geo","word"],["video","practice"],["reinforce"],4.6),
 ("7th grade math (მე-7 კლასი)","cc-seventh-grade-math",7,7,2,["dec","eq","geo","stat"],["video","practice"],["reinforce"],4.6),
 ("8th grade math (მე-8 კლასი)","cc-eighth-grade-math",8,8,2,["eq","func","geo","alg"],["video","practice"],["reinforce"],4.6),
 ("Arithmetic (არითმეტიკა)","arithmetic",3,6,1,["num","frac","dec"],["video","practice"],["reinforce"],4.5),
 ("Basic geometry and measurement","basic-geo",4,7,1,["geo","meas"],["video","practice"],["reinforce"],4.4),
 ("Pre-algebra (ალგებრის წინარე)","pre-algebra",6,8,2,["alg","eq","num","frac"],["video","practice"],["reinforce","advance"],4.5),
 ("Algebra basics","algebra-basics",7,9,1,["alg","eq"],["video","practice"],["reinforce"],4.5),
 ("Algebra 1","algebra",8,10,2,["alg","eq","func","word"],["video","practice","test"],["reinforce","exam"],4.7),
 ("Geometry","geometry",9,10,2,["geo"],["video","practice","test"],["reinforce","exam"],4.5),
 ("Algebra 2","algebra2",10,11,3,["alg","func","eq"],["video","practice","test"],["advance","exam"],4.6),
 ("Trigonometry","trigonometry",10,12,3,["trig","func"],["video","practice"],["advance"],4.5),
 ("Precalculus","precalculus",11,12,3,["func","trig","alg"],["video","practice","test"],["advance","exam"],4.6),
 ("Statistics and probability","statistics-probability",7,12,2,["stat"],["video","practice"],["reinforce","advance"],4.6),
 ("AP Calculus AB","ap-calculus-ab",11,12,3,["calc","func"],["video","practice","test"],["advance","exam"],4.7),
]
for t,slug,a,b,l,tp,f,g,r in ka:
    add(title=t,provider="Khan Academy",grade_min=a,grade_max=b,level=l,topics=tp,format=f,goal=g,
        rating=r,language="en",url=KA+slug,source="Khan Academy",kind="platform")

# ---- ნიმუშის (demo) ჩანაწერები ქართული სასწავლო გეგმის თემატიკით ----
# (სათაური, კლასები, თემები, ფორმატები, მიზნები, დონეები)
D = [
 ("ათვლა და მოქმედებები 100-ის ფარგლებში",1,3,["num"],["video","game"],["reinforce"],[1]),
 ("ფიგურები და გაზომვა დაწყებითში",1,4,["geo","meas"],["video","game"],["reinforce"],[1]),
 ("გამრავლების ტაბულა თამაშებით",2,4,["num"],["game","practice"],["reinforce"],[1,2]),
 ("წილადების პირველი ნაბიჯები",3,5,["frac"],["video","practice"],["reinforce"],[1,2]),
 ("ტექსტური ამოცანები დაწყებით საფეხურზე",2,5,["word","num"],["practice","test"],["reinforce"],[1,2]),
 ("ათწილადები და პროცენტი",5,7,["dec","num"],["video","practice"],["reinforce","advance"],[1,2,3]),
 ("მოქმედებები წილადებზე",5,7,["frac","num"],["video","practice","test"],["reinforce","exam"],[1,2,3]),
 ("პერიმეტრი, ფართობი და მოცულობა",5,8,["geo","meas"],["video","practice"],["reinforce"],[1,2]),
 ("ლოგიკური და ოლიმპიადური ამოცანები",5,9,["olymp","word"],["practice","test"],["advance"],[2,3]),
 ("განტოლებები და უტოლობები",6,9,["eq","alg"],["video","practice","test"],["reinforce","exam","advance"],[1,2,3]),
 ("ალგებრული გამოსახულებები და სწრაფი გამრავლების ფორმულები",7,9,["alg"],["video","practice"],["reinforce","advance"],[1,2,3]),
 ("სამკუთხედები და მათი თვისებები",7,9,["geo"],["video","practice","test"],["reinforce","exam"],[1,2,3]),
 ("ფუნქციის შესავალი და გრაფიკები",8,10,["func"],["video","practice"],["reinforce","advance"],[1,2,3]),
 ("ტექსტური ამოცანები განტოლებებით",7,10,["word","eq"],["practice","test"],["reinforce","exam"],[2,3]),
 ("კვადრატული განტოლებები",8,10,["eq","alg"],["video","practice","test"],["reinforce","exam"],[2,3]),
 ("ალბათობა და სტატისტიკის საფუძვლები",8,11,["stat"],["video","practice"],["reinforce"],[1,2,3]),
 ("ტრიგონომეტრიის საფუძვლები",9,11,["trig"],["video","practice","test"],["reinforce","exam","advance"],[2,3]),
 ("სტერეომეტრია: სხეულები",9,12,["geo","meas"],["video","practice"],["reinforce","exam"],[2,3]),
 ("წარმოებული: გაგება და გამოყენება",11,12,["calc","func"],["video","practice"],["advance","exam"],[2,3]),
 ("ინტეგრალის შესავალი",11,12,["calc"],["video","practice"],["advance"],[3]),
 ("ეროვნული გამოცდები: ალგებრა და ფუნქციები",11,12,["alg","func","eq"],["test","practice"],["exam"],[2,3]),
 ("ეროვნული გამოცდები: გეომეტრია",11,12,["geo","trig"],["test","practice"],["exam"],[2,3]),
]
for t,a,b,tp,f,g,lv in D:
    for l in lv:
        rating = round(random.uniform(3.6,4.8)*2)/2 if False else round(random.uniform(3.6,4.8),1)
        add(title=f"{t} ({ {1:'საბაზისო',2:'საშუალო',3:'გაღრმავებული'}[l] })",provider="ნიმუშის ჩანაწერი (ჩასანაცვლებელი)",
            grade_min=a,grade_max=b,level=l,topics=tp,format=f,goal=g,rating=rating,language="ka",url="",
            source="დემო მონაცემი",kind="demo")

out = {"meta":{"version":"0.1","count":len(courses),"note":"kind=demo ჩანაწერები და ყველა rating საწყისი ნიმუშია; საბოლოო ვერსიაში ექსპერტულად დასაზუსტებელია."},
       "vocab":{"topics":TOPICS,"formats":FORMATS,"goals":GOALS,"levels":{str(k):v for k,v in LEVELS.items()}},
       "courses":courses}
(ROOT/"data/courses.json").write_text(json.dumps(out,ensure_ascii=False,indent=1),encoding="utf-8")
(ROOT/"data/courses.js").write_text("window.COURSES_DATA = "+json.dumps(out,ensure_ascii=False)+";\n",encoding="utf-8")
print(len(courses),"courses;", sum(c["kind"]=="platform" for c in courses),"platform")
