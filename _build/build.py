"""Build the generated pages of davidparkphd.com from the data below.

Writes episodes/index.html, one page per episode, resources/index.html and sitemap.xml, and keeps the nav and
footer of every page (homepage and About included) the same. Hand-written pages keep their own body.

Release day for an episode (Release procedure step 4). Set its "youtube" id, run this, check, commit, push.

Email sign-up. The form posts to the email service in SIGNUP. Until its form id is set, the sign-up stays off the
live pages, so no form goes up that doesn't work. PREVIEW=1 python3 website/build.py shows it for a local check.

Usage: python3 website/build.py (or python3 website/site/_build/build.py, the same script)

This file lives in the site repo under _build/ (GitHub Pages does not publish folders that start with _), so the
GitHub job in .github/workflows/youtube-sync.yml can run it. YouTube ids live in _build/youtube.json, which that
job fills in when an episode goes public (_build/youtube_sync.py).
"""
import html, os, re
from datetime import date
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
BASE = "https://www.davidparkphd.com"
# The stylesheet link carries a hash of styles.css, so browsers load a changed stylesheet instead of a cached one.
import hashlib
CSS_V = hashlib.sha1((SITE / "styles.css").read_bytes()).hexdigest()[:8]

# The book's four parts (VS-356, 2026-12-06), series order v7: a kickoff and 19 episodes
# (ENT lectures/Series plan/Series relaunch map v1 (2026-12-06).md).
PARTS = [
    ("Find a Real Opportunity", 1, 4),
    ("Test Before You Commit", 5, 6),
    ("Build a Business That Wins", 7, 14),
    ("Decide Whether to Bet", 15, 19),
]
PART_WAYS = ["Think like a strategist", "Learn like a scientist", "Build like an engineer", "Decide like an investor"]
COURSE_TITLES = ["Why a Good Idea Isn't Enough", "Where Do Good Opportunities Come From?", "Who Should Be Your First Customer?",
                 "Why Can't You Trust What Customers Tell You?", "What Should You Test First in Your Business Idea?",
                 "When Should You Change or Drop Your Business Idea?", "Why Would Anyone Switch to You?",
                 "Should You Worry About Someone Stealing Your Idea?", "How Will Your Business Make Money?",
                 "Why Do Popular Businesses Go Broke?", "How Much Should You Charge?", "How Will Customers Find and Buy From You?",
                 "What Could Stop Your Business Before It Starts?", "Who Should You Start This Business With?",
                 "How Much Money Do You Need to Get Started?", "Can a Profitable Business Run Out of Cash?",
                 "Whose Money Should You Take?", "Why Do Polished Pitches Still Fail?", "Is It Worth It for You?"]

# Episodes with a decided upload title (Series plan/Episode titles.md). Later ones appear as they are decided.
EPISODES = [
    dict(n=1, slug="is-your-business-idea-a-good-opportunity", title="Why a Good Idea Isn't Enough",
         youtube=None, chips=["MERIT"],
         card="Quibi had $1.75 billion and still missed one question. How to tell an idea you like from an opportunity worth pursuing.",
         lede="If you're sure about a business idea, how do you know it's a good opportunity? Ask what would have to be true for it to work, and how sure you really are of each part.",
         about=["In 2020, Quibi launched with $1.75 billion and leaders from the top of Hollywood and Silicon Valley, and about six months later it announced it was shutting down. Before the money went in, nobody had answered the one question the whole plan rested on.",
                "This episode shows a different way to look at any idea. Instead of asking whether it's good, ask what would have to be true for it to work, and how sure you really are of each part. It runs Quibi through five questions, MERIT (Market, Edge, Returns, Implementation, Team), then does the same for Maya, a home cook with a dinner-delivery idea, at your own scale."],
         merit=[("M", "Market", "Do enough people want it, badly enough?"),
                ("E", "Edge", "Why would they pick yours over what they do now?"),
                ("R", "Returns", "Will it make enough money to be worth it?"),
                ("I", "Implementation", "Can you build it and deliver it?"),
                ("T", "Team", "Are you the right people to do it?")],
         chapters=[("0:00", "Quibi's $1.75 billion question"), ("0:59", "A good idea or a good opportunity?"), ("1:31", "Quibi, part by part"),
                   ("3:08", "Maya's idea, at your own scale"), ("4:02", "Knowing vs. feeling sure"), ("4:44", "How big is \"enough\"?"),
                   ("5:11", "A weak spot isn't a failed exam"), ("6:21", "Who would you sell to first?"), ("6:56", "Found or built"),
                   ("7:06", "Back to Quibi"), ("7:42", "The MERIT test"), ("8:06", "Recap"), ("8:24", "Try this"),
                   ("8:49", "The worksheet, and what's next")],
         worksheet="what-has-to-be-true",
         sources_title="Sources",
         sources=[("Cooper, A. C., Woo, C. Y., & Dunkelberg, W. C. (1988). Entrepreneurs' perceived chances for success. Journal of Business Venturing, 3(2), 97-108 (2,994 NFIB members surveyed in 1985; how sure they felt, not who succeeded)", "https://doi.org/10.1016/0883-9026(88)90020-1"),
                  ("Denrell, J. (2003). Vicarious learning, undersampling of failure, and the myths of management. Organization Science, 14(3), 227-243", "https://doi.org/10.1287/orsc.14.2.227.15164"),
                  ('Anthony Ha, TechCrunch, April 5, 2020, "Quibi launches its mobile streaming service in the middle of the quarantine era"', "https://techcrunch.com/2020/04/05/quibi-launches-its-mobile-streaming-service-in-the-middle-of-the-quarantine-era/"),
                  ('Associated Press, October 21, 2020, "Short-video app Quibi shutting down just months after launch"', "https://www.ksat.com/business/2020/10/21/short-video-app-quibi-shutting-down-just-months-after-launch/"),
                  ('Quibi, October 21, 2020, "An open letter from Quibi" (archived copy)', "http://web.archive.org/web/20201022230831/https://quibi-hq.medium.com/an-open-letter-from-quibi-8af6b415377f"),
                  ('NBC News, October 22, 2020, "A look at why Quibi failed so soon after launching" (subscriber figures as reported, and the Katzenberg quote)', "https://www.nbcnews.com/business/business-news/look-why-quibi-failed-so-soon-after-launching-n1244312")],
         note="Maya is an illustrative example, and her numbers are illustrative. Photo of Jeffrey Katzenberg by World Travel & Tourism Council, CC BY 2.0."),
    dict(n=2, slug="where-do-good-opportunities-come-from", title="Where Do Good Opportunities Come From?",
         youtube=None, chips=["Market", "MERIT"],
         card="Why some people spot opportunities everyone else misses, and where to look for your own.",
         lede="Good opportunities rarely come from trying to think one up. Here's where they usually start, and how to find five problems of your own.",
         about=["Ben Francis tried phone apps and a social network before he started sewing gym tops in his family's garage. Only the garage became Gymshark.",
                "This episode looks at where good opportunities really come from: a problem people already pay for, wait for or work around, in a place you know better than most, at a moment when something has just changed. Then it runs the garage through the MERIT test, and you find five problems of your own."],
         merit=[("M", "Market", "Who is the customer, how many are there, and will they pay?"),
                ("E", "Edge", "Why you, and what stops others copying you once it works?"),
                ("R", "Returns", "Does the price cover the cost, and is it worth it for you?"),
                ("I", "Implementation", "Can you build it, reach the people who want it and deliver?"),
                ("T", "Team", "Do you have the skills it takes, and who do you need to bring in?")],
         chapters=[("0:00", "The garage that became Gymshark"), ("0:41", "Where it came from"), ("1:40", "Why now?"),
                   ("2:06", "How you know a problem is real"), ("2:29", "What you know decides what you see"), ("4:04", "From a fix to a business"),
                   ("4:35", "What MERIT is"), ("4:53", "The garage, letter by letter"), ("6:05", "What happened next"),
                   ("6:50", "Finding yours"), ("8:18", "Next time")],
         worksheet="problem-journal-page",
         sources_title="Sources",
         sources=[('Gymshark, "The Official Gymshark Story" (the company\'s own account)', "https://www.gymshark.com/blog/article/the-official-gymshark-story"),
                  ("Forbes Australia, April 7, 2023, on Ben Francis and Gymshark (valuation from the 2020 deal as reported)", "https://www.forbes.com.au/news/billionaires/forbes-rich-list-gymshark-founder-ben-francis-rise-to-success/"),
                  ('Sequoia Capital, "Writing a Business Plan" ("why now?")', "https://www.sequoiacap.com/article/writing-a-business-plan/"),
                  ("Eckhardt, J. T., & Shane, S. A. (2003). Opportunities and entrepreneurship. Journal of Management, 29(3), 333-349", "https://doi.org/10.1016/S0149-2063(02)00225-8"),
                  ("Shane, S. (2000). Prior knowledge and the discovery of entrepreneurial opportunities. Organization Science, 11(4), 448-469", "https://doi.org/10.1287/orsc.11.4.448.14602"),
                  ("Shah, S. K., & Tripsas, M. (2007). The accidental entrepreneur: The emergent and collective process of user entrepreneurship. Strategic Entrepreneurship Journal, 1(1-2), 123-140", "https://doi.org/10.1002/sej.15"),
                  ("Park, Rha, Shah and Chattopadhyay (2024), Industrial and Corporate Change, 33(1), 64-89", "https://doi.org/10.1093/icc/dtad072")],
         note="Money is given in US dollars, converted from pounds at about $1.50 to the pound."),
    dict(n=3, slug="who-should-be-your-first-customer", title="Who Should Be Your First Customer?",
         youtube=None, chips=["Market"],
         card="Why the first customer you pick matters more than the size of the market, and how to choose the one to start with.",
         lede="Not every customer is the right first customer. Here's how to pick the group to start with, and why that choice matters so much.",
         about=["In 2009 Hoka brought out a running shoe people called a clown shoe, while the whole market was buying thin, barefoot-style shoes. It didn't try to win everyone. It won ultrarunners first, the people who had the problem worst, and they led everyday runners to it.",
                "This episode shows how to pick your first customer: the group already doing the most about the problem, that you can reach, that talks to each other and leads to the next group. Then you rate three groups for your own idea and pick one."],
         merit=[("M", "Market", "Who is the customer, how many are there, and will they pay?"),
                ("E", "Edge", "Why you, and what stops others copying you once it works?"),
                ("R", "Returns", "Does the price cover the cost, and is it worth it for you?"),
                ("I", "Implementation", "Can you build it, reach the people who want it and deliver?"),
                ("T", "Team", "Do you have the skills it takes, and who do you need to bring in?")],
         chapters=[("0:00", "The clown shoe"), ("0:51", "The first group"), ("1:40", "Why them"), ("2:10", "Why the first group matters"),
                   ("2:51", "How to spot them"), ("3:24", "A study at 3M"), ("3:55", "Where to find them"), ("4:35", "One race, and the beachhead"),
                   ("5:27", "Why the last one matters"), ("6:15", "Moving inland"), ("6:52", "What it means"), ("7:22", "Your turn"),
                   ("8:47", "Next time")],
         worksheet="first-customer-sheet",
         sources_title="Sources",
         sources=[('Gordy Megroz, Outside, December 2013, "The Clown Shoe That\'s Changing Minimalist Running"', "https://www.outsideonline.com/outdoor-gear/run/clown-shoe-thats-changing-minimalist-running/"),
                  ("Deckers Outdoor Corporation (Deckers Brands), Form 10-K for the fiscal year ended March 31, 2026 (Hoka net sales)", "https://www.sec.gov/Archives/edgar/data/910521/000162828026037664/deck-20260331.htm"),
                  ("Lilien, G. L., Morrison, P. D., Searls, K., Sonnack, M., & von Hippel, E. (2002). Performance assessment of the lead user idea-generation process for new product development. Management Science, 48(8), 1042-1059", "https://doi.org/10.1287/mnsc.48.8.1042.171"),
                  ("von Hippel, E., Franke, N., & Prügl, R. (2009). Pyramiding: Efficient search for rare subjects. Research Policy, 38(9), 1397-1406", "https://doi.org/10.1016/j.respol.2009.07.005"),
                  ("Goldenberg, J., Libai, B., & Muller, E. (2002). Riding the saddle: How cross-market communications can create a major slump in sales. Journal of Marketing, 66(2), 1-16", "https://doi.org/10.1509/jmkg.66.2.1.18472")],
         note="The beachhead idea is from Geoffrey Moore's Crossing the Chasm (1991). Money is given in US dollars."),
    dict(n=4, slug="why-cant-you-trust-what-customers-tell-you", title="Why Can't You Trust What Customers Tell You?",
         youtube=None, chips=["Market"],
         card="Why what people say about your idea can mislead you, and what to ask instead.",
         lede="What customers tell you costs them nothing to say. Here's why asking more people doesn't fix it, and three things to do instead.",
         about=["In 1985 Coca-Cola asked nearly 200,000 people which cola tasted better, and most picked a new, sweeter Coke. The company replaced its 99-year-old recipe. Seventy-nine days later, the original was back. Nobody had lied.",
                "This episode shows why what customers tell you is cheap talk, because saying it costs them nothing, and why asking more people doesn't fix it (a charity daffodil study at Cornell). Then three things to do instead: ask about the past, ask for a commitment, and ask what they'd give up. You finish with ten conversations to run on your own idea."],
         merit=[("M", "Market", "Who is the customer, how many are there, and will they pay?"),
                ("E", "Edge", "Why you, and what stops others copying you once it works?"),
                ("R", "Returns", "Does the price cover the cost, and is it worth it for you?"),
                ("I", "Implementation", "Can you build it, reach the people who want it and deliver?"),
                ("T", "Team", "Do you have the skills it takes, and who do you need to bring in?")],
         chapters=[("0:00", "What Coca-Cola heard"), ("0:44", "The tests and the phone calls"), ("1:48", "What the taste tests missed"),
                   ("2:20", "Cheap talk"), ("3:05", "Why asking more people doesn't fix it"), ("5:00", "Three things to do instead"),
                   ("5:46", "The Mom Test"), ("6:16", "Ask for a commitment"), ("6:55", "Ask what they'd give up"), ("7:12", "The answer"),
                   ("7:49", "Your turn"), ("9:04", "What to test first")],
         worksheet="interview-question-sheet",
         sources_title="Sources",
         sources=[('The Coca-Cola Company, "New Coke: The Most Memorable Marketing Blunder Ever?" (company history page)', "https://www.coca-colacompany.com/about-us/history/new-coke-the-most-memorable-marketing-blunder-ever"),
                  ('Christopher Klein, HISTORY, "Why Coca-Cola\'s \'New Coke\' Flopped" (2015, updated)', "https://www.history.com/news/why-coca-cola-new-coke-flopped"),
                  ('Epley, N., & Dunning, D. (2000). Feeling "holier than thou": Are self-serving assessments produced by errors in self- or social prediction? Journal of Personality and Social Psychology, 79(6), 861-875', "https://doi.org/10.1037/0022-3514.79.6.861"),
                  ("Webb, T. L., & Sheeran, P. (2006). Does changing behavioral intentions engender behavior change? A meta-analysis of the experimental evidence. Psychological Bulletin, 132(2), 249-268", "https://doi.org/10.1037/0033-2909.132.2.249"),
                  ("Morwitz, V. G., Steckel, J. H., & Gupta, A. (2007). When do purchase intentions predict sales? International Journal of Forecasting, 23(3), 347-364", "https://doi.org/10.1016/j.ijforecast.2007.05.015"),
                  ("Ouellette, J. A., & Wood, W. (1998). Habit and intention in everyday life: The multiple processes by which past behavior predicts future behavior. Psychological Bulletin, 124(1), 54-74", "https://doi.org/10.1037/0033-2909.124.1.54"),
                  ("Rob Fitzpatrick, The Mom Test (2013)", "https://www.momtestbook.com/")],
         note="The daffodil study is Epley and Dunning (2000)."),
]

# YouTube ids, set by hand or by _build/youtube_sync.py when the episode goes public. Keys are episode numbers.
import json
_YT = json.loads((SITE / "_build" / "youtube.json").read_text()) if (SITE / "_build" / "youtube.json").exists() else {}
for _ep in EPISODES:
    _ep["youtube"] = _YT.get(str(_ep["n"])) or _ep["youtube"]

WORKSHEETS = {
    "what-has-to-be-true": dict(name="What Has to Be True? Worksheet", ep=1, pdf="what-has-to-be-true-worksheet.pdf",
                                img="worksheet-01-preview.jpg",
                                text="Write down what a business depends on, and see which parts you know and which you only believe. The five MERIT questions and the exercise from episode 1, on one page."),
    "problem-journal-page": dict(name="Problem Journal Page", ep=2, pdf="problem-journal-page.pdf",
                                 img="worksheet-02-preview.jpg",
                                 panel="Five problems from a place you know, and the one MERIT question to answer next.",
                                 text="Write down five problems people pay for, wait for or work around in a place you know, star your favorite, and note the one MERIT question you can't answer about it yet. From episode 2."),
    "first-customer-sheet": dict(name="First Customer Sheet", ep=3, ep_title="Who Should Be Your First Customer?", pdf="first-customer-sheet.pdf",
                                 img="worksheet-03-preview.jpg",
                                 panel="Three groups who have your problem, the four beachhead questions and your ten conversations, on one page.",
                                 text="Put three groups who have your problem side by side, rate them on the four beachhead questions, and talk to ten people from the group that comes out best. From episode 3."),
    "interview-question-sheet": dict(name="Interview Question Sheet", ep=4, ep_title="Why Can't You Trust What Customers Tell You?", pdf="interview-question-sheet.pdf",
                                     img="worksheet-04-preview.jpg",
                                     panel="Questions about what people did, one small thing to ask for, and a count of how far each person went.",
                                     text="Plan questions about what people did, not what they say they would do, ask each person for something small, and count how far each one went. From episode 4."),
    "what-to-test-first-sheet": dict(name="What to Test First Sheet", ep=5, ep_title="What Should You Test First in Your Business Idea?", pdf="what-to-test-first-sheet.pdf",
        img="worksheet-05-preview.jpg",
        panel="Your limit, the guess that could sink you, and a test with its pass mark written down first.",
        text="Set your limit first, find the guess that could sink you, and design a test with its pass mark written down before anyone sees it. From episode 5."),
    "persevere-pivot-or-perish-sheet": dict(name="Persevere, Pivot or Perish Sheet", ep=6, ep_title="When Should You Change or Drop Your Business Idea?", pdf="persevere-pivot-or-perish-sheet.pdf",
                                            img="worksheet-06-preview.jpg",
                                            panel="Your pass mark and your stop line side by side, written before the result comes in.",
                                            text="Write your pass mark and your stop line side by side before the result comes in, then hold the result against them and decide to persevere, pivot or perish. From episode 6."),
    "value-proposition-sheet": dict(name="Value Proposition Sheet", ep=7, ep_title="Why Would Anyone Switch to You?", pdf="value-proposition-sheet.pdf",
        img="worksheet-07-preview.jpg",
        panel="A value curve, the four moves and your value proposition.",
        text="Draw a value curve, sort it by the four moves to find a curve worth switching to, then read your value proposition off it. From episode 7."),
    "barrier-checklist": dict(name="Barrier Checklist", ep=8, ep_title="Should You Worry About Someone Stealing Your Idea?", pdf="barrier-checklist.pdf",
        img="worksheet-08-preview.jpg",
        panel="What a rival would need to copy you, the barriers you have today and whether a patent would matter.",
        text="Name what a well-funded rival would need to copy you, which barriers you have today and which you're only hoping for, and whether a patent would matter. From episode 8."),
    "business-model-sheet": dict(name="Business Model Sheet", ep=9, ep_title="How Will Your Business Make Money?", pdf="business-model-sheet.pdf",
        img="worksheet-09-preview.jpg",
        panel="Your promise in the middle, eight boxes around it and the box to test first.",
        text="Put your one-sentence promise in the middle, fill the other eight boxes around it, and test first the box most likely to change your decision. From episode 9."),
    "breakeven-and-economic-model-sheet": dict(name="Breakeven and Economic Model Sheet", ep=10, ep_title="Why Do Popular Businesses Go Broke?", pdf="breakeven-and-economic-model-sheet.pdf",
        img="worksheet-10-preview.jpg",
        panel="Your breakeven sales a month, the four parts of your economic model and the lever to pull first.",
        text="Find how many sales a month you need to break even, rate the four parts of your economic model, and pick the lever to pull first. From episode 10."),
    "price-test-sheet": dict(name="Price Test Sheet", ep=11, ep_title="How Much Should You Charge?", pdf="price-test-sheet.pdf",
        img="worksheet-11-preview.jpg",
        panel="What customers do today, whether the price can pay for your goal and a test of three prices.",
        text="Start from what your customers do today and its full cost, check the price can pay for your goal with the customers you can reach, then let real money choose between three prices. From episode 11."),
    "channel-and-buying-steps-sheet": dict(name="Channel and Buying Steps Sheet", ep=12, ep_title="How Will Customers Find and Buy From You?", pdf="channel-and-buying-steps-sheet.pdf",
        img="worksheet-12-preview.jpg",
        panel="Your next ten customers, their buying steps, a channel that pays and your promise.",
        text="Name your next ten customers, walk them through the buying steps, find a channel that wins customers for less than they're worth, and write the promise you'll say when you ask them to buy. From episode 12."),
    "make-it-work-map": dict(name="Make-It-Work Map", ep=13, ep_title="What Could Stop Your Business Before It Starts?", pdf="make-it-work-map.pdf",
        img="worksheet-13-preview.jpg",
        panel="Three checks before you build. Can you make it, is it allowed and safe, and who could say no.",
        text="Before you build, run the three checks. Can you make it, is it allowed and safe, and what if someone you depend on says no? From episode 13."),
    "critical-task-map": dict(name="Critical-Task Map", ep=14, ep_title="Who Should You Start This Business With?", pdf="critical-task-map.pdf",
        img="worksheet-14-preview.jpg",
        panel="Who does each critical task, and four things to settle in writing.",
        text="Choose people for the work your business needs, then settle four things in writing before anyone puts money in. From episode 14."),
    "runway-sheet": dict(name="Runway Sheet", ep=15, ep_title="How Much Money Do You Need to Get Started?", pdf="runway-sheet.pdf",
        img="worksheet-15-preview.jpg",
        panel="Your spending before the first sale, your burn and runway, your stop line and your quit point.",
        text="Add up what you spend before the first customer pays, work out your burn and runway, double the months you expect, and set your stop line and your quit point. From episode 15."),
    "money-fit-sheet": dict(name="Money Fit Sheet", ep=17, ep_title="Whose Money Should You Take?", pdf="money-fit-sheet.pdf",
        img="worksheet-17-preview.jpg",
        panel="Every kind of money you could use, its price and the order you'd ask.",
        text="List every kind of money you could use and the price each one charges, put them in the order you'd ask, and work out the growth an investor would need from you. From episode 17."),
    "ten-hardest-questions-worksheet": dict(name="Ten-Hardest-Questions Worksheet", ep=18, ep_title="Why Do Polished Pitches Still Fail?", pdf="ten-hardest-questions-worksheet.pdf",
        img="worksheet-18-preview.jpg",
        panel="The questions a skeptic will ask, and what you know or are still guessing.",
        text="Write the questions a skeptic will ask, mark each answer as something you know or something you're guessing, and fix the fatal flaw before you pitch. From episode 18."),
    "business-plan-map": dict(name="Business Plan Map", ep=18, ep_title="Why Do Polished Pitches Still Fail?", pdf="business-plan-map.pdf",
        img="business-plan-map-preview.jpg",
        panel="Each part of a business plan, the episodes that teach it and the sheets to fill first.",
        text="For each part of a standard business plan, see which episodes teach it, which free sheets to fill first and what to bring from them. From episode 18."),
    "worth-it-to-you-sheet": dict(name="Worth It to You Sheet", ep=19, ep_title="Is It Worth It for You?", pdf="worth-it-to-you-sheet.pdf",
        img="worksheet-19-preview.jpg",
        panel="What it would have to become, the price of trying, your honest odds and your next step.",
        text="Write what the business would have to become, work out the price of trying and your honest odds, then set your next step's limit, pass mark and stop line before you begin. From episode 19."),
}

# Kit (kit.com) form. Set form_id from the form's embed code (Kit > Grow > Landing pages and forms > the form > Embed > HTML).
SIGNUP = dict(form_id="10049880")
SIGNUP_LIVE = bool(SIGNUP["form_id"])
SIGNUP_SHOWN = SIGNUP_LIVE or os.environ.get("PREVIEW") == "1"

NAV = [("Shows", "/shows/"), ("Courses", "/courses/"), ("Book", "/book/"), ("Resources", "/resources/"), ("About", "/about.html")]
FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@112,600;112,800&family=Oswald:wght@500;600;700&family=Nunito:wght@400;600;700&display=swap" rel="stylesheet">'
FOOTER = """<footer>
 <div class="wrap">
  <a class="logo" href="/"><img src="/images/logo-dark.png" width="400" height="44" alt="David Park PhD"></a>
 </div>
</footer>"""
e = html.escape


def nav(active=None):
    cur = ' aria-current="page"'
    links = "".join(f'<a href="{h}"{cur if t == active else ""}>{t}</a>' for t, h in NAV)
    return f' <nav>\n  <a class="logo" href="/"><img src="/images/logo.png" width="400" height="44" alt="David Park PhD"></a>\n  <div class="menu">{links}</div>\n </nav>'


def signup():
    if not SIGNUP_SHOWN:
        return "<!-- signup --><!-- /signup -->"
    action = f"https://app.kit.com/forms/{SIGNUP['form_id']}/subscriptions" if SIGNUP_LIVE else "#"
    return f"""<!-- signup -->
<section class="join" id="signup">
 <div class="wrap">
  <div>
   <div class="kicker">Free email</div>
   <h2>Get each new episode and its <span class="mark">worksheet</span></h2>
   <p>One short email when a new episode comes out, with the worksheet that goes with it. No spam, and you can unsubscribe at any time.</p>
  </div>
  <form class="signup" action="{action}" method="post">
   <label class="sr" for="signup-email">Email address</label>
   <input id="signup-email" type="email" name="email_address" placeholder="Your email address" autocomplete="email" required>
   <button class="btn coral" type="submit">Sign up</button>
  </form>
  <div class="fine">By signing up you agree to receive these emails. See the <a href="/privacy.html">privacy note</a>.</div>
 </div>
</section>
<!-- /signup -->"""


def page(path, title, desc, body, active=None, image="og-image.jpg"):
    url = BASE + "/" + path.replace("index.html", "")
    doc = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:image" content="{image if image.startswith("http") else BASE + "/images/" + image}">
<meta property="og:url" content="{url}">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="{url}">
<link rel="icon" type="image/png" sizes="32x32" href="/images/favicon-32.png">
<link rel="apple-touch-icon" href="/images/apple-touch-icon.png">
{FONTS}
<link rel="stylesheet" href="/styles.css?v={CSS_V}">
</head>
<body>
<div class="wrap">
{nav(active)}
{body}
</div>

{signup()}
{FOOTER}
</body>
</html>
"""
    out = SITE / path
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(doc)
    return url


def part_of(n):
    return next(i for i, p in enumerate(PARTS, 1) if p[1] <= n <= p[2])


def chips(ep):
    k = part_of(ep["n"])
    return "".join(f'<span class="chip c">{e(c)}</span>' for c in ep["chips"]) + f'<span class="chip">Part {k}. {e(PARTS[k - 1][0])}</span>'


def ep_href(ep):
    return f"/episodes/{ep['slug']}.html" if ep.get("slug") else None


def card(ep):
    href = ep_href(ep)
    src = f'https://i.ytimg.com/vi/{ep["youtube"]}/hqdefault.jpg' if ep.get("youtube") else f'/images/ep{ep["n"]:02d}-thumbnail.jpg'
    top = f'<img src="{src}" alt="Episode {ep["n"]} thumbnail">' if href else '<div class="ph grid">Coming next</div>'
    inner = f"""
    {top}
    <div class="body">
     <div class="kicker">EP. {ep["n"]}</div>
     <h3>{e(ep["title"])}</h3>
     <p>{e(ep["card"])}</p>
     <div class="chips">{chips(ep)}</div>
    </div>
   """
    return f'   <a class="card" href="{href}">{inner}</a>' if href else f'   <div class="card">{inner}</div>'


def worksheet_offer(key, link_episode=True):
    w = WORKSHEETS[key]
    ep = next((x for x in EPISODES if x["n"] == w["ep"]), None) or dict(n=w["ep"], title=w["ep_title"], slug=None)
    kb = round((SITE / "resources" / w["pdf"]).stat().st_size / 1024)
    href = ep_href(ep) if link_episode else None
    goes = (f'<a href="{href}">Episode {ep["n"]}. {e(ep["title"])}</a>' if href
            else f'Episode {ep["n"]}. {e(ep["title"])}' if link_episode else f'Episode {ep["n"]}')
    return f"""  <div class="offer">
   <img src="/images/{w["img"]}" alt="The {e(w["name"])}">
   <div>
    <div class="kicker">Worksheet for episode {ep["n"]}</div>
    <h2>{e(w["name"])}</h2>
    <p>{e(w["text"])}</p>
    <a class="btn coral" href="/resources/{w["pdf"]}" download>Download the worksheet (PDF, {kb} KB)</a>
    <div class="fine">Goes with {goes}. Free to use and share with credit.</div>
   </div>
  </div>"""


def episode_page(ep, nxt):
    k = part_of(ep["n"])
    if ep["youtube"]:
        player = f'<iframe src="https://www.youtube-nocookie.com/embed/{ep["youtube"]}" title="{e(ep["title"])}" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>'
        stamp = lambda t, s: f'<a href="https://www.youtube.com/watch?v={ep["youtube"]}&amp;t={sum(int(x) * 60 ** i for i, x in enumerate(reversed(t.split(":"))))}s"><time>{t}</time>{e(s)}</a>'
    else:
        player = f'<img src="/images/ep{ep["n"]:02d}-thumbnail.jpg" alt="Episode {ep["n"]} thumbnail"><span class="soon">Coming to YouTube soon</span>'
        stamp = lambda t, s: f"<time>{t}</time>{e(s)}"
    merit = "".join(f'<li><b>{l}</b><div><strong>{e(w)}</strong>{e(q)}</div></li>' for l, w, q in ep["merit"])
    chapters = "".join(f"<li>{stamp(t, s)}</li>" for t, s in ep["chapters"])
    sources = "".join(f'<li>{e(t)}, <a href="{u}">{e(u.split("//")[1].split("/")[0].replace("www.", ""))}</a></li>' for t, u in ep["sources"])
    w = WORKSHEETS[ep["worksheet"]]
    nhref = ep_href(nxt) if nxt else None
    ntitle = f'<a href="{nhref}">{e(nxt["title"])}</a>' if nhref else e(nxt["title"])
    body = f""" <section class="pagehead">
  <div class="crumb"><a href="/courses/">Evidence-Based Entrepreneurship</a> / Part {k}. {e(PARTS[k - 1][0])}</div>
  <div class="kicker">Episode {ep["n"]}</div>
  <h1 class="ph1">{e(ep["title"])}</h1>
  <p class="lede">{e(ep["lede"])}</p>
 </section>

 <div class="ep">
  <div>
   <div class="player">{player}</div>
   <div class="prose">
    <h2>About this episode</h2>
    {"".join(f"<p>{e(p)}</p>" for p in ep["about"])}
    <h2>The five MERIT questions</h2>
    <p>For each one, write down what would have to be true, how good it looks, and how you know.</p>
    <ol class="qlist">{merit}</ol>
    <h2>Chapters</h2>
    <ol class="chapters">{chapters}</ol>
    <h2>{e(ep["sources_title"])}</h2>
    <ul class="sources">{sources}</ul>
    <p class="note">{e(ep["note"])}</p>
   </div>
  </div>
  <aside class="side">
   <div class="panel">
    <img src="/images/{w["img"]}" alt="The {e(w["name"])}">
    <div class="kicker">Free worksheet</div>
    <h3>{e(w["name"])}</h3>
    <p>{e(w.get("panel", "The five questions and the exercise from this episode, on one page."))}</p>
    <a class="btn coral" href="/resources/{w["pdf"]}" download>Download (PDF)</a>
   </div>
   <div class="panel">
    <div class="kicker">Next episode</div>
    <h3>{ntitle}</h3>
    <p>{e(nxt["card"])}{"" if nhref else (" Coming soon." if nxt["card"] else "Coming soon.")}</p>
   </div>
  </aside>
 </div>"""
    return page(f"episodes/{ep['slug']}.html", f"{ep['title']} | David Park PhD", ep["card"], body, "Episodes", image=f"ep{ep['n']:02d}-thumbnail.jpg")


def episodes_index():
    parts = []
    for i, (name, a, b) in enumerate(PARTS, 1):
        out = [x for x in EPISODES if a <= x["n"] <= b and ep_href(x)]
        status = ", ".join(f'<a href="{ep_href(x)}">Episode {x["n"]} {"is out" if x["youtube"] else "coming soon"}</a>' for x in out) or "Coming soon"
        rng = f"Episodes {a} and {b}" if b == a + 1 else f"Episodes {a} to {b}"
        parts.append(f'<div class="part"><b>{i}</b><div><h3>{e(name)}</h3><small>{rng}. {status}</small></div></div>')
    body = f""" <section class="pagehead">
  <div class="kicker">Evidence-Based Entrepreneurship Series</div>
  <h1 class="ph1">Episodes</h1>
  <p class="lede">Nineteen episodes on one question. You have a business idea. Is it worth pursuing? Each one comes with a free worksheet.</p>
 </section>
 <section class="tight">
  <div class="cards">
{chr(10).join(card(x) for x in EPISODES)}
  </div>
 </section>
 <section>
  <div class="head"><h2>The series in four parts</h2></div>
  <div class="parts">{"".join(parts)}</div>
 </section>"""
    return page("episodes/index.html", "Episodes | David Park PhD", "All episodes of the Evidence-Based Entrepreneurship series from David Park PhD, with a free worksheet for each.", body, "Episodes")


# The Merit Test course stays "coming soon" until episode 1 is public on the David Park PhD channel (WD-61): youtube_sync.py
# then records its id and the banner, the course page and the homepage course row switch to the episodes by themselves.
COURSE_SOON = not _YT.get("1")

# The book on Amazon (David, 2026-12-21): "Pre-order on Amazon" until January 4, 2027, then "Buy on Amazon".
AMAZON_URL = "https://www.amazon.com/dp/B0HWYRD5NN"  # Kindle pre-order (David, 2026-12-22)


def amazon_btn():
    label = "Pre-order on Amazon" if date.today() < date(2027, 1, 4) else "Buy on Amazon"
    return f'<a class="btn coral" href="{AMAZON_URL}" target="_blank" rel="noopener">{label}</a>' if AMAZON_URL else ""


def home_book_buttons():
    """Homepage book block: Amazon first once the listing is live, otherwise Learn more is the main button."""
    if AMAZON_URL:
        return amazon_btn() + '<a class="btn ghost" href="/book/">Learn more</a>'
    return '<a class="btn coral" href="/book/">Learn more</a>'
# The kickoff video and the YouTube course (playlist) for the Courses page (2026-12-21). The kickoff stays off the Shows page.
COURSE_KICKOFF = dict(youtube="Rm9-HTZ8UVQ", title="How to Test a Business Idea Before You Bet Years on It")
COURSE_PLAYLIST = "https://www.youtube.com/playlist?list=PLWff3nWilJIU"

# Show episodes and other full videos from the channel, written by youtube_sync.py (newest first).
_VID = json.loads((SITE / "_build" / "videos.json").read_text()) if (SITE / "_build" / "videos.json").exists() else {}
VIDEOS = _VID.get("items", [])
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()

# Every full video on the channel is a show: one list, newest first, no categories (Business Now and Business Story dropped 2026-12-06).
SHOWS_LINE = "Short shows on business: the news, company stories and the research behind them."


def merit_cover():
    tiles = "".join('<b class="o">R</b>' if c == "R" else f"<b>{c}</b>" for c in "MERIT")
    return f'<div class="mcover"><div class="the">THE</div><div class="mtiles">{tiles}</div><div class="the">TEST</div></div>'


def show_videos():
    """Show episodes that are out, newest first (a video still without a date goes last)."""
    # Course videos (the kickoff, any "[EPn] ... | Evidence-based Entrepreneurship Course" title, any id in youtube.json) stay off Shows (David, 2026-12-25).
    course_ids = {COURSE_KICKOFF["youtube"], *_YT.values()}
    def is_course(v):
        return v["id"] in course_ids or re.search(r"evidence-based entrepreneurship course|^\s*\[ep\s*\d+\]", v["title"], re.I)
    return sorted((v for v in VIDEOS if not is_course(v)), key=lambda v: v["published"] or "", reverse=True)


def when(v):
    y, m = v["published"][:4], v["published"][5:7]
    return f"{MONTHS[int(m) - 1]} {y}" if y and m else ""


def video_href(v):
    return f"/episodes/{v.get('slug') or re.sub('[^a-z0-9]+', '-', v['title'].lower()).strip('-')}.html"


def linkify(text):
    out, last = [], 0
    for m in re.finditer(r"https?://[^\s<>()]+[^\s<>().,;]", text):
        out.append(e(text[last:m.start()])); u = m.group(0)
        out.append(f'<a href="{e(u)}">{e(u.split("//", 1)[1].split("/")[0].replace("www.", ""))}</a>'); last = m.end()
    return "".join(out) + e(text[last:])


SOCIAL_LINE = re.compile(r"^(instagram|youtube|website|linkedin|tiktok|x|twitter)\b.*https?://", re.I)


def show_episode_page(v):
    """A page for one show episode, built from its YouTube description: summary, chapters, sources and notes."""
    blocks = [bl.strip() for bl in re.split(r"\n\s*\n", v.get("description", "")) if bl.strip()]
    about, notes, chapters, sources, seen_chapters = [], [], [], [], False
    for bl in blocks:
        lines = [l.strip() for l in bl.split("\n") if l.strip()]
        head = lines[0].rstrip(":").lower()
        if head == "chapters":
            seen_chapters = True
            for l in lines[1:]:
                m = re.match(r"(\d+(?::\d+)+)\s+(.*)", l)
                if m:
                    secs = sum(int(x) * 60 ** i for i, x in enumerate(reversed(m.group(1).split(":"))))
                    chapters.append(f'<li><a href="https://www.youtube.com/watch?v={v["id"]}&amp;t={secs}s"><time>{m.group(1)}</time>{e(m.group(2))}</a></li>')
        elif head in ("sources", "references"):
            sources += [f"<li>{linkify(l)}</li>" for l in lines[1:]]
        elif all(SOCIAL_LINE.match(l) for l in lines) or all(l.startswith("#") for l in lines):
            continue                                    # account links and hashtags stay on YouTube
        else:
            (notes if seen_chapters else about).append("<p>" + "<br>".join(linkify(l) for l in lines) + "</p>")
    player = f'<iframe src="https://www.youtube-nocookie.com/embed/{v["id"]}" title="{e(v["title"])}" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>'
    sec = lambda title, inner: f"<h2>{title}</h2>{inner}" if inner else ""
    others = [x for x in show_videos() if x["id"] != v["id"]][:3]
    more = "".join(f'<li><a href="{video_href(x)}">{e(x["title"])}</a></li>' for x in others)
    body = f""" <section class="pagehead">
  <div class="crumb"><a href="/shows/">Shows</a></div>
  <div class="kicker">Show{" · " + when(v) if when(v) else ""}</div>
  <h1 class="ph1">{e(v["title"])}</h1>
 </section>

 <div class="ep">
  <div>
   <div class="player">{player}</div>
   <div class="prose">
    {sec("About this episode", "".join(about))}
    {sec("Chapters", '<ol class="chapters">' + "".join(chapters) + "</ol>" if chapters else "")}
    {sec("Sources", '<ul class="sources">' + "".join(sources) + "</ul>" if sources else "")}
    {"".join(n.replace("<p>", '<p class="note">', 1) for n in notes)}
   </div>
  </div>
  <aside class="side">
   <div class="panel">
    <div class="kicker">Shows</div>
    <h3>David Park PhD</h3>
    <p>{e(SHOWS_LINE)}</p>
    <a class="btn coral" href="https://www.youtube.com/watch?v={v["id"]}" target="_blank" rel="noopener">Watch on YouTube</a>
   </div>
   {f'<div class="panel"><div class="kicker">More shows</div><ul class="morelist">{more}</ul></div>' if more else ""}
  </aside>
 </div>"""
    desc = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", about[0]))[:200] if about else v["title"]
    return page(video_href(v).lstrip("/"), f"{v['title']} | David Park PhD", desc, body, "Shows",
                image=f"https://i.ytimg.com/vi/{v['id']}/hqdefault.jpg")


def video_card(v, label="Show"):
    return f"""   <a class="card" href="{video_href(v)}">
    <img src="https://i.ytimg.com/vi/{v["id"]}/hqdefault.jpg" alt="" loading="lazy">
    <div class="body">
     <div class="kicker">{e(label)}{" · " + when(v) if when(v) else ""}</div>
     <h3>{e(v["title"])}</h3>
    </div>
   </a>"""


def home_show_cards():
    """The homepage Shows row: recent shows with thumbnails, swiped or scrolled sideways (David, 2026-12-06)."""
    vids = show_videos()[:12]
    if not vids:
        return '<!-- shows -->\n   <p class="soon-note">The first shows are coming soon.</p>\n   <!-- /shows -->'
    cards = "\n".join(f"""   <a class="sc" href="{video_href(v)}">
    <img src="https://i.ytimg.com/vi/{v["id"]}/hqdefault.jpg" alt="" loading="lazy">
    <div class="sb"><div class="kicker">{when(v)}</div><h3>{e(v["title"])}</h3></div>
   </a>""" for v in vids)
    return "<!-- shows -->\n" + cards + "\n   <!-- /shows -->"


def home_hub():
    """The four picture cards under the headline: Shows, Courses, Book, Resources (option A; Book before Resources, David, 2026-12-22, David, 2026-12-06)."""
    from datetime import date as _d
    vids = show_videos()
    show_img = (f'<img src="https://i.ytimg.com/vi/{vids[0]["id"]}/hqdefault.jpg" alt="">' if vids
                else '<div class="paperbg"></div>')
    n = len(vids)
    book_tag = "Out January 4" if _d.today() < _d(2027, 1, 4) else "Out now"
    course_tag = "Free · coming soon" if COURSE_SOON else "Free · 19 episodes"
    cards = [
        ("/shows/", show_img, f"{n} show{'s' if n != 1 else ''}", "Shows",
         "Short shows on business news and company stories, checked against the research.", "Watch the shows"),
        ("/courses/", '<div class="hgrid"><img src="/images/david-park-headshot.webp" alt=""></div>', course_tag, "Courses",
         "Evidence-Based Entrepreneurship, a free course in 19 short episodes.", "See the course"),
        ("/book/", '<div class="paperbg"><img class="cover" src="/images/the-merit-test-cover.webp" alt=""></div>', book_tag, "Book",
         "The MERIT Test: how to know if your business idea is worth the bet.", "About the book"),
        ("/resources/", '<div class="paperbg"><img class="sheet" src="/images/worksheet-01-preview.jpg" alt=""></div>', "Free · no sign-up", "Resources",
         "Free worksheets, the MERIT workbook and the Startup Financials tool.", "Get the resources"),
    ]
    out = "".join(f"""
  <a class="hc" href="{h}">{img}<div class="b"><h3>{t}</h3><p>{d}</p><span class="go">{c} →</span></div></a>"""
                  for h, img, tag, t, d, c in cards)
    return "<!-- hub -->" + out + "\n  <!-- /hub -->"

def course_card(wide):
    chips = ('<span class="chip c">Coming soon</span><span class="chip">19 episodes</span><span class="chip">Free worksheets</span>' if COURSE_SOON
             else '<span class="chip c">MERIT</span><span class="chip">Free worksheets</span>')
    return f"""   <a class="card coursecard{" wide" if wide else ""}" href="/courses/">
    {merit_cover()}
    <div class="body">
     <div class="kicker">Free course</div>
     <h3>The Merit Test</h3>
     <p>You have a business idea. Is it worth pursuing? Short episodes in order, each with a one-page worksheet.</p>
     <div class="chips">{chips}</div>
    </div>
   </a>"""


def course_hero(tag, where):
    """The course card: David's original grid-paper hero, with his photo and credentials (as on the site before WD-63)."""
    first = next((x for x in EPISODES if ep_href(x)), EPISODES[0])
    label = "Evidence-Based Entrepreneurship · Free course" + (", coming soon" if COURSE_SOON else "")
    if COURSE_SOON:
        btns = ('<a class="btn coral" href="/courses/">About the course</a>' if where == "home" else "") + '<a class="btn ghost" href="/resources/">Free worksheets</a>'
        soon = '<p class="soon-note">The course starts soon. Sign up below to hear when episode 1 is out.</p>' if where == "courses" else ""
    else:
        kick = "/courses/#kickoff"   # the Courses page, which starts the kickoff video (David, 2026-12-21)
        btns = f'<a class="btn coral" href="{kick}">Start here!</a><a class="btn ghost" href="/resources/">Free worksheets</a>'
        soon = ""
    creds = ('<div class="creds"><span>David Park <b class="phd">PhD</b>, professor of entrepreneurship at Syracuse University</span><span>Poets&amp;Quants Best 40 Under 40 MBA Professor</span><span>Poets&amp;Quants Top 50 Undergrad Business Professor</span><span>SBA Instructor of the Year</span></div>'
             if where == "courses" else "")   # the homepage card leaves out the name and awards (David, 2026-11-05)
    return f""" <div class="hero grid course-hero on-{where}">
  <div class="copy">
   <div class="series">{label}</div>
   <{tag} class="hh">Evidence-based tools<br> <span class="nw">for <em>starting a business.</em></span></{tag}>
   <p>Before you bet your savings or your career on a business idea, find out what has to be true for it to work. Short episodes built on research, and a free worksheet to test your own idea.</p>
   {soon}{btns}
  </div>
  <div class="photo"><img src="/images/david-park-headshot.webp" alt="David Park"></div>
  {creds}
 </div>"""


def book_page():
    """The Merit Test, the book (BK-18: Amazon and the email list at launch; release January 4, 2027 on Amazon, David 2026-12-19)."""
    merit = EPISODES[0]["merit"]
    qs = "".join(f'<li><b>{l}</b><div><strong>{e(w)}</strong>{e(q)}</div></li>' for l, w, q in merit)
    body = f""" <section class="pagehead">
  <div class="offer book bookhead">
   <img src="/images/the-merit-test-cover.webp?v=20261209" width="560" height="840" alt="Cover of The Merit Test by David Park PhD, an evidence-based startup guide. Navy cover with the word MERIT spelled in five white tiles, the R tile in coral and slightly askew.">
   <div>
    <div class="kicker">Book, out January 4</div>
    <h1 class="ph1">The <span class="mark">Merit Test</span></h1>
    <p class="lede">How to Know If Your Business Idea Is Worth the Bet</p>
    <p><b>It isn't a test you pass. It's a test you put your idea through.</b></p>
    <p class="soon-note">Out January 4, 2027 on Amazon. Sign up below to hear the day it's out.</p>
    {"<p>" + amazon_btn() + "</p>" if AMAZON_URL else ""}
   </div>
  </div>
 </section>
 <section class="tight">
  <div class="topics">
   <div class="tbox">
    <h3>What's inside</h3>
    <p>The Merit Test is the framework David Park developed and uses in his teaching. The book walks through it one question at a time, with the research behind each one and real companies that got it right or wrong.</p>
    <ol class="qlist">{qs}</ol>
   </div>
   <div class="tbox">
    <h3>Who it's for</h3>
    <p>Anyone with a business idea who wants to find out, before betting too much on it, whether it's worth pursuing. You don't need a business background.</p>
    <h3 style="margin-top:22px">Free workbook</h3>
    <p>The MERIT Opportunity Assessment Workbook goes with the book: ten outputs that take your own idea from a first assessment to a decision. It's a free download.</p>
    <p><a class="btn coral" href="/workbook/">Get the workbook</a></p>
    <h3 style="margin-top:22px">Start free now</h3>
    <p>The free course, Evidence-Based Entrepreneurship, covers the same questions in short episodes, each with a one-page worksheet.</p>
    <p><a class="btn ghost" href="/courses/">See the course</a><a class="btn ghost" href="/resources/">Free worksheets</a></p>
   </div>
  </div>
 </section>"""
    return page("book/index.html", "The Merit Test | Book | David Park PhD",
                "The Merit Test by David Park PhD: how to know if your business idea is worth the bet. Out January 4, 2027 on Amazon.",
                body, "Book", image="the-merit-test-cover.webp")


def shows_index():
    vids = show_videos()
    grid = ('  <div class="cards showeps">\n' + "\n".join(video_card(v) for v in vids) + "\n  </div>") if vids \
        else '  <p class="soon-note">The first shows are coming soon. Sign up below to hear when they are out.</p>'
    body = f""" <section class="pagehead">
  <div class="kicker">Shows</div>
  <h1 class="ph1">Shows</h1>
  <p class="lede">{e(SHOWS_LINE)} Each one is checked against the evidence. The newest is first.</p>
 </section>
 <section class="tight show" id="all">
{grid}
 </section>"""
    return page("shows/index.html", "Shows | David Park PhD", "Short business shows from David Park PhD: the news, company stories and the research behind them.", body, "Shows")


def course_watch():
    k = COURSE_KICKOFF
    return f""" <section class="tight" id="kickoff">
  <div class="ep">
   <div>
    <div class="player"><iframe id="kickoff-video" src="https://www.youtube-nocookie.com/embed/{k["youtube"]}" title="{e(k["title"])}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe></div>
   </div>
   <aside class="side">
    <div class="panel">
     <div class="kicker">Start here</div>
     <h3>{e(k["title"])}</h3>
     <p>A short kickoff: what the course does, the five MERIT questions and the four parts. Then start with episode 1. New episodes every day at 4 PM Eastern.</p>
     <a class="btn coral" href="{COURSE_PLAYLIST}">Watch the course on YouTube</a>
    </div>
   </aside>
  </div>
 </section>
 <script>
 (function () {{
  function play() {{
   if (location.hash !== "#kickoff") return;
   var f = document.getElementById("kickoff-video");
   if (!f || f.src.indexOf("autoplay=1") > -1) return;
   f.src += (f.src.indexOf("?") > -1 ? "&" : "?") + "autoplay=1&playsinline=1";
   document.getElementById("kickoff").scrollIntoView();
  }}
  play(); window.addEventListener("hashchange", play);
 }})();
 </script>"""


def courses_index():
    parts = []
    for i, (name, a, bb) in enumerate(PARTS, 1):
        out = [x for x in EPISODES if a <= x["n"] <= bb and ep_href(x)]
        status = "Coming soon" if COURSE_SOON else (", ".join(f'<a href="{ep_href(x)}">Episode {x["n"]} {"is out" if x["youtube"] else "coming soon"}</a>' for x in out) or "Coming soon")
        rng = f"Episodes {a} and {bb}" if bb == a + 1 else f"Episodes {a} to {bb}"
        eps = "".join(f"<li><span>{n}</span>{e(COURSE_TITLES[n - 1])}</li>" for n in range(a, bb + 1))
        parts.append(f'<div class="part"><b>{i}</b><div><h3>{e(name)}</h3><small><em>{PART_WAYS[i - 1]}.</em> {rng}. {status}</small><ol class="eplist">{eps}</ol></div></div>')
    merit = "".join(f"<span><b>{l}</b>{w}</span>" for l, w in [("M", "Market"), ("E", "Edge"), ("R", "Returns"), ("I", "Implementation"), ("T", "Team")])
    first = next((x for x in EPISODES if ep_href(x)), EPISODES[0])
    body = f""" <section class="pagehead tight-top">
{course_hero("h1", "courses")}
 </section>
 {"" if COURSE_SOON else course_watch()}
 {"" if COURSE_SOON else chr(10).join([' <section class="tight">', '  <div class="cards">', chr(10).join(card(x) for x in EPISODES), '  </div>', ' </section>'])}
 <section>
  <div class="topics">
   <div class="tbox">
    <h3>The Merit Test</h3>
    <p>The framework David Park developed and uses throughout the course: five plain questions to ask about any business.</p>
    <div class="merit">{merit}</div>
   </div>
   <div class="tbox">
    <h3>The course in four parts</h3>
    <p>A short kickoff, then 19 episodes, from a first idea to the decision to go ahead.</p>
    <div class="parts">{"".join(parts)}</div>
   </div>
  </div>
 </section>"""
    return page("courses/index.html", "Evidence-Based Entrepreneurship | Free course | David Park PhD",
                ("Coming soon. " if COURSE_SOON else "") + "Evidence-Based Entrepreneurship, a free course from David Park PhD: 19 short episodes on whether a business idea is worth pursuing, built on his Merit Test framework, with a free worksheet for each.", body, "Courses")


def episodes_redirect():
    """/episodes/ moved to /courses/ (WD-63). Episode pages keep their own addresses."""
    (SITE / "episodes/index.html").write_text("""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>The Merit Test | David Park PhD</title>
<meta http-equiv="refresh" content="0; url=/courses/"><link rel="canonical" href="https://www.davidparkphd.com/courses/">
<meta name="robots" content="noindex"></head>
<body><p>The episodes are now in <a href="/courses/">The Merit Test course</a>.</p></body></html>
""")


WORKBOOK = dict(pdf="merit-opportunity-assessment-workbook.pdf", docx="merit-opportunity-assessment-workbook.docx",
                img="workbook-cover-preview.webp", pages=57)
WORKBOOK_OUTPUTS = [
    ("I. Find a Real Opportunity", [(1, "Initial MERIT assessment"), (2, "First customer and evidence")]),
    ("II. Test Before You Commit", [(3, "The guess to test first"), (4, "Decision rules and your limit")]),
    ("III. Build a Business That Wins", [(5, "Edge and barriers"), (6, "Business and economic model"),
                                         (7, "Price and winning customers"), (8, "Making it work and the team")]),
    ("IV. Decide Whether to Bet", [(9, "Projections and funding strategy"), (10, "The evidence-based case")]),
]


def workbook_offer(heading_tag="h2"):
    """BK-51: the workbook is a free download, no code and no email."""
    w = WORKBOOK
    kb = lambda k: round((SITE / "resources" / w[k]).stat().st_size / 1024)
    mb = f'{(SITE / "resources" / w["pdf"]).stat().st_size / 1048576:.1f}'
    return f"""  <div class="offer">
   <img src="/images/{w["img"]}" alt="Cover of the MERIT Opportunity Assessment Workbook by David Park, PhD, showing the five MERIT questions and the four parts.">
   <div>
    <div class="kicker">Free workbook</div>
    <{heading_tag}>MERIT Opportunity Assessment Workbook</{heading_tag}>
    <p>The workbook that goes with the book The Merit Test. Ten outputs take one business idea from a first assessment to a decision you can defend, with sheets for testing, pricing, cash and the case you'd make to a skeptic. It works on its own, too.</p>
    <a class="btn coral" href="/resources/{w["pdf"]}" download>Download the workbook (PDF, {mb} MB)</a>
    <a class="btn ghost" href="/resources/{w["docx"]}" download>Editable Word version ({kb("docx")} KB)</a>
    <div class="fine">{w["pages"]} pages, US letter. Free to print, copy and fill in for your own use.</div>
   </div>
  </div>"""


def workbook_page():
    rows = "".join(
        f'<p><b>{e(part)}</b><br>' + "<br>".join(f"{n}. {e(name)}" for n, name in outs) + "</p>"
        for part, outs in WORKBOOK_OUTPUTS)
    body = f""" <section class="pagehead">
  <div class="kicker">Free download</div>
  <h1 class="ph1">The MERIT <span class="mark">Workbook</span></h1>
  <p class="lede">Put your own business idea through the test, one sheet at a time.</p>
 </section>
 <section class="tight">
{workbook_offer()}
 </section>
 <section class="tight">
  <div class="topics">
   <div class="tbox">
    <h3>The ten outputs</h3>
    {rows}
    <p>Plus add-ons for industry analysis, milestones, critical risks and a pitch outline, and templates for a decision journal, a stop memo and a problem journal.</p>
   </div>
   <div class="tbox">
    <h3>How to use it</h3>
    <p>Pick one business idea and write it on the cover. Work in order if you're starting from scratch, or turn to the sheet for the decision in front of you. Each sheet names the chapter of the book that goes deeper.</p>
    <p>Copy a sheet whenever you run a new test or change course, and keep the old ones. The record of what you believed and what you found is part of the point.</p>
    <h3 style="margin-top:22px">More free tools</h3>
    <p><a class="btn ghost" href="/resources/financial-statements/">Startup Financials</a><a class="btn ghost" href="/resources/">All resources</a></p>
   </div>
  </div>
 </section>"""
    return page("workbook/index.html", "Free MERIT Workbook | David Park PhD",
                "The free MERIT Opportunity Assessment Workbook from David Park PhD: ten outputs that take a business idea from a first assessment to a decision. PDF and editable Word.",
                body, "Resources", image="workbook-cover-preview.webp")


def resources_index():
    body = f""" <section class="pagehead">
  <div class="kicker">Free resources</div>
  <h1 class="ph1">Resources</h1>
  <p class="lede">One-page worksheets that go with the episodes, for working through your own idea. Free to use and share with credit.</p>
 </section>
 <section class="tight">
  <div class="head"><h2>Workbook</h2></div>
{workbook_offer()}
 </section>
 <section class="tight">
  <div class="head"><h2>Worksheets</h2></div>
{chr(10).join(worksheet_offer(k) for k in WORKSHEETS)}
 </section>
 <section class="tight">
  <div class="head"><h2>Tools</h2></div>
  <div class="tbox">
   <h3>Startup Financials</h3>
   <p>A free tool that turns your assumptions into five years of projected financial statements, an income statement, a balance sheet and a cash flow statement, with breakeven, funding and tax estimates. The results are only as good as the assumptions behind them. It's a teaching model, not audited statements or tax, legal or accounting advice.</p>
   <p><a class="btn coral" href="/resources/financial-statements/">Open the tool</a></p>
  </div>
 </section>
 <section>
  <div class="tbox soonbox">
   <h3>More on the way</h3>
   <p>A new worksheet comes with each episode, and short guides for hands-on steps will follow. New ones appear here first.</p>
  </div>
 </section>"""
    return page("resources/index.html", "Resources | David Park PhD", "The free MERIT workbook, worksheets and a free financial statements tool from David Park PhD.", body, "Resources")



def home_latest():
    """The homepage banner and its two episode cards: the newest episode that is out (or episode 1) and the one after it."""
    from datetime import date as _d
    fresh = [v for v in show_videos() if v["published"] and (_d.today() - _d.fromisoformat(v["published"])).days <= 14]
    show_strip = None
    if fresh:
        v = fresh[0]
        show_strip = f'<div class="strip">New show. <a href="{video_href(v)}"><b>{e(v["title"])}</b></a> Watch it now.</div>'
    if COURSE_SOON:
        return (show_strip or '<div class="strip">Coming soon. <b>Evidence-Based Entrepreneurship</b>, a free course in 19 short episodes, each with a free worksheet.</div>',
                "<!-- latest -->\n" + course_hero("h2", "home") + "\n   <!-- /latest -->")
    out = [x for x in EPISODES if x["youtube"] and ep_href(x)]
    latest = out[-1] if out else EPISODES[0]
    i = EPISODES.index(latest)
    cards = course_hero("h2", "home")   # no episode cards on the homepage (David, 2026-12-21)
    if out:
        strip = show_strip or f'<div class="strip">New episode. <a href="{ep_href(latest)}"><b>{e(latest["title"])}</b></a> Watch it now, with its free worksheet.</div>'
    else:
        strip = '<div class="strip">New free course. <b>Evidence-Based Entrepreneurship</b>. Episode 1 is coming soon, and its free worksheet is ready now.</div>'
    return strip, "<!-- latest -->\n" + cards + "\n   <!-- /latest -->"


def sync_shared(path, active=None):
    """Give a hand-written page the shared nav and footer."""
    p = SITE / path
    s = p.read_text()
    s = re.sub(r" <nav>.*?</nav>", lambda m: nav(active), s, count=1, flags=re.S)
    s = re.sub(r"<footer>.*?</footer>", lambda m: FOOTER, s, count=1, flags=re.S)
    s = re.sub(r'href="/styles\.css(\?v=\w+)?"', f'href="/styles.css?v={CSS_V}"', s)
    s = re.sub(r"\n?<!-- signup -->.*?<!-- /signup -->\n?", "\n", s, flags=re.S)
    s = s.replace("\n<footer>", "\n" + signup() + "\n<footer>", 1)
    if path == "index.html":
        strip, latest = home_latest()
        s = re.sub(r'<div class="strip">.*?</div>', lambda m: strip, s, count=1, flags=re.S)
        s = re.sub(r"<!-- latest -->.*?<!-- /latest -->", lambda m: latest, s, count=1, flags=re.S)
        s = re.sub(r"<!-- shows -->.*?<!-- /shows -->", lambda m: home_show_cards(), s, count=1, flags=re.S)
        s = re.sub(r"<!-- hub -->.*?<!-- /hub -->", lambda m: home_hub(), s, count=1, flags=re.S)
        s = re.sub(r"<!-- amazon -->.*?<!-- /amazon -->", lambda m: "<!-- amazon -->" + home_book_buttons() + "<!-- /amazon -->", s, count=1, flags=re.S)
    p.write_text(s)


def signup_pages():
    """The privacy note and the thank-you page the email service sends people to after they sign up."""
    if not SIGNUP_SHOWN:
        return []
    privacy = """ <section class="pagehead prose">
  <div class="kicker">Privacy</div>
  <h1 class="ph1">Privacy note</h1>
  <p class="lede">What happens to your email address when you sign up.</p>
  <h2>What is collected</h2>
  <p>Only the email address you type into the sign-up form.</p>
  <h2>What it is used for</h2>
  <p>To send you an email when a new episode and its worksheet come out. It is never sold or shared for anyone else's marketing.</p>
  <h2>Who handles it</h2>
  <p>The list is kept by Kit (kit.com), the email service that sends the emails. Kit may record whether an email was opened, to help keep the list healthy.</p>
  <h2>Leaving the list</h2>
  <p>Every email has an unsubscribe link. One click removes you, and you can also reply to any email to ask for your address to be deleted.</p>
  <p class="note">This site itself sets no cookies and runs no tracking.</p>
 </section>"""
    thanks = """ <section class="pagehead">
  <div class="kicker">Almost done</div>
  <h1 class="ph1">Check your inbox</h1>
  <p class="lede">An email is on its way to confirm your address. Click the button in it, and you're on the list.</p>
  <p style="margin-top:28px"><a class="btn coral" href="/resources/">Get the free worksheets</a><a class="btn ghost" href="/courses/">Start the free course</a></p>
 </section>"""
    urls = [page("privacy.html", "Privacy note | David Park PhD", "What happens to your email address when you sign up for David Park PhD emails.", privacy)]
    page("thanks.html", "Thanks for signing up | David Park PhD", "Check your inbox to confirm your sign-up.", thanks)
    return urls


def main():
    urls = [BASE + "/", BASE + "/about.html", shows_index(), courses_index(), resources_index(), book_page(), workbook_page()]
    urls += [show_episode_page(v) for v in show_videos()]
    episodes_redirect()
    eps = [x for x in EPISODES]
    for i, ep in enumerate(eps):
        if ep_href(ep):
            nxt = eps[i + 1] if i + 1 < len(eps) else dict(n=ep["n"] + 1, title=COURSE_TITLES[ep["n"]], slug=None, card="")
            urls.append(episode_page(ep, nxt))
    urls += signup_pages() if SIGNUP_LIVE else []
    if SIGNUP_SHOWN and not SIGNUP_LIVE:
        signup_pages()
    for k, w in WORKSHEETS.items():
        urls.append(f"{BASE}/resources/{w['pdf']}")
    urls.append(f"{BASE}/resources/{WORKBOOK['pdf']}")
    sync_shared("index.html")
    sync_shared("about.html", "About")
    today = date.today().isoformat()
    (SITE / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                      + "".join(f"  <url><loc>{u}</loc><lastmod>{today}</lastmod></url>\n" for u in urls) + "</urlset>\n")
    print("\n".join(urls))


if __name__ == "__main__":
    main()
