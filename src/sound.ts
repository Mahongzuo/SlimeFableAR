export type Cue='spawn'|'stroke'|'lift'|'land'|'head'|'snap'|'crunch'|'gulp'
export class Voice{
  enabled=true
  private audio?:AudioContext
  private last=-1
  async unlock(){
    if(!this.enabled||!window.AudioContext)return
    this.audio??=new AudioContext()
    if(this.audio.state==='suspended')await this.audio.resume()
  }
  play(cue:Cue){
    const a=this.audio
    if(!a||!this.enabled||a.state!=='running')return
    const now=a.currentTime
    if(cue==='stroke'&&now-this.last<1.3)return
    if(cue==='stroke')this.last=now
    const notes:Record<Cue,number[][]>={
      crunch:[[0,890,115,.047],[.058,1150,132,.044],[.17,610,183,.076]],
      gulp:[[0,640,112,.14],[.12,230,543,.12]],
      spawn:[[0,780,330,.18],[.14,530,950,.15]],
      stroke:[[0,360,560,.22],[.13,440,390,.23],[.27,370,640,.24]],
      lift:[[0,260,1030,.19]], land:[[0,560,210,.14],[.105,320,430,.08]],
      head:[[0,570,1050,.14],[.115,840,1280,.16]], snap:[[0,960,580,.045],[.08,700,430,.05]]
    }
    for(const [delay,f1,f2,len] of notes[cue]){
      const st=now+delay,osc=a.createOscillator(),gain=a.createGain()
      osc.frequency.setValueAtTime(f1,st);osc.frequency.exponentialRampToValueAtTime(f2,st+len)
      gain.gain.setValueAtTime(.00001,st);gain.gain.exponentialRampToValueAtTime(.055,st+.012)
      gain.gain.exponentialRampToValueAtTime(.00001,st+len)
      osc.connect(gain);gain.connect(a.destination);osc.start(st);osc.stop(st+len)
    }
  }
}
