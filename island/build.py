# index.html = head.html + the script (story.js, with the packed rocks and stone grain near its top)
js=open('story.js').read(); mark='/* ---------- shader pieces ---------- */'
assert js.count(mark)==1
js=js.replace(mark,open('rocks.js').read()+open('grain.js').read()+'\n'+mark)
open('index.html','w').write(open('head.html').read()+'<script type="module">\n'+js+'</script>\n</body>\n</html>\n')
