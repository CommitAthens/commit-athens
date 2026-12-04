import json,subprocess,sys
# usage: make_voice.py <n>  -> creates permanent voice from preview n
n=int(sys.argv[1]); d=json.load(open('design_out.json')); p=d['previews'][n-1]
body={"voice_name":f"Γιαγιά Φρόσω {n}","voice_description":"Very old Greek grandmother, shaky and warm (Commit Athens hackathon)","generated_voice_id":p['generated_voice_id']}
json.dump(body,open('mv.json','w'),ensure_ascii=False)
out=subprocess.run(['./el.sh','POST','/v1/text-to-voice','mv.json'],capture_output=True,text=True).stdout
print(json.loads(out).get('voice_id') or out[:500])
