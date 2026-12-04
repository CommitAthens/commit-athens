import json,os,sys
# usage: python3 build_agent.py <voice_id> [whitelist]
# GRANNY_REAL_PHONE: the real grandparent's number (E.164), never committed.
voice=sys.argv[1]; whitelist=sys.argv[2] if len(sys.argv)>2 else "(καμία)"
here=os.path.dirname(os.path.abspath(__file__))
prompt=open(os.path.join(here,'prompt.md')).read()
real_phone=os.environ["GRANNY_REAL_PHONE"]
cfg={
 "name":"Γιαγιά Φρόσω — Commit Athens",
 "tags":["hackathon","commit-athens"],
 "conversation_config":{
  "agent":{
   "language":"el",
   "first_message":"[coughs] Ναι;… Εμπρός;… Ποιος είναι;",
   "dynamic_variables":{"dynamic_variable_placeholders":{"whitelist":whitelist}},
   "prompt":{
    "llm":"deepseek-v41-flash","temperature":0.7,"prompt":prompt,
    "built_in_tools":{
     "end_call":{"type":"system","name":"end_call","description":"","params":{"system_tool_type":"end_call"}},
     "transfer_to_number":{"type":"system","name":"transfer_to_number",
      "description":"Δίνει το τηλέφωνο στον αληθινό άνθρωπο. Μόνο αν ο αριθμός είναι στη λίστα της οικογένειας ή αν ο καλών είπε «μουσακάς».",
      "params":{"system_tool_type":"transfer_to_number","enable_client_message":False,
       "transfers":[{"transfer_destination":{"type":"phone","phone_number":real_phone},
         "condition":"Ο αριθμός του καλούντα είναι στη λίστα της οικογένειας, ή ο καλών είπε τη λέξη «μουσακάς».",
         "transfer_type":"conference"}]}}
    }
   }
  },
  "asr":{"quality":"high","provider":"scribe_realtime","user_input_audio_format":"pcm_16000",
         "keywords":["μουσακάς","μουσακά","γιαγιά","Φρόσω","εγγονός","IBAN","κωδικός","κάρτα","PIN","τράπεζα","αστυνομία"]},
  "tts":{"model_id":"eleven_v4_turbo","voice_id":voice,"agent_output_audio_format":"pcm_16000",
         "expressive_mode":True,"stability":0.5,"similarity_boost":0.8,"speed":0.9},
  "turn":{"turn_eagerness":"patient","turn_timeout":15.0},
  "conversation":{"max_duration_seconds":1800}
 }
}
json.dump(cfg,open(os.path.join(here,'agent.json'),'w'),ensure_ascii=False,indent=1)
