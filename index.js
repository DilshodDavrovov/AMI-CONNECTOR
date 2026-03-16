
const AmiClient         = require('asterisk-ami-client');
const express           = require('express')
const cookieParser      = require('cookie-parser')
const cors              = require('cors')
const fetch             = require('node-fetch')


// dfdf

const asterisk_server_ip = '192.168.90.171' 
const c1_server_ip = '192.168.1.89'

const dials = {}
const in_dials = {}
const ami_clients = {}

let client = new AmiClient({
    reconnect: true,
    keepAlive: true
});

const app  = express()
app.use(express.json()) 
app.use(cookieParser()) 
app.use(cors()) 
app.listen(4222, () => {
    console.log(`ASTERISK-1C connector start`)
})

client.connect('admin1c', '12345678', {host: asterisk_server_ip, port: 5038})
 .then(amiConnection => {
 
     client
         .on('connect', () => console.log('connect'))
         .on('event', event => sent1C(event))
         //.on('data', chunk => console.log(chunk))
         .on('response', response => sent1C(response))
         .on('disconnect', () => console.log('disconnect'))
         .on('reconnection', () => console.log('reconnection'))
         .on('internalError', error => console.log(error))
 })
 .catch(error => console.log(error));

 for (let index = 180; index <= 190; index++) {
    let Operator_name = index.toString();
    let client_operator = new AmiClient({
        reconnect: true,
        keepAlive: true
    });
    client_operator.connect(Operator_name, index.toString()+"-2023", {host: asterisk_server_ip, port: 5038})
    .then(amiConnection => {
        ami_clients[index.toString()] = client_operator
        // client_operator.on('connect', () => {
            
        // })
    })
    .catch(error => console.log(error));    
 }

app.get('/call', (req, res) => {
    const params        = req.query
    const CallerID      = params.CallerID
    const Exten         = params.Exten
    ami_clients[CallerID].action({
                     Action: 'Originate',
                     Channel: 'PJSIP/'+CallerID,
                     Context: 'from-internal',
                     Exten: Exten,
                     Priority: '1',
                     ActionID: '1C-Action CallerID='+CallerID+'; Exten='+Exten+';',
                     CallerID: CallerID,
                     Variable: 'ANSWER=1',
                     Variable: '_ACC=2',
                 }); 
    res.send({success:true, 'CallerID':CallerID,'Exten':Exten})
})

app.get('/end', (req, res) => {
    const params       = req.query
    const Channel      = params.Channel

    client.action({
                     Action: 'Hangup',
                     Channel: Channel
                 }); 
    res.send({success:true, 'Channel':Channel})
})

app.get('/pig', (req, res) => {
    res.send('pong')
})

app.get('/test', (req, res) => {
    res.send({success:true})
})

async function sent1C(data) {
    try {
        // Incoming
        if (data.ActionID !== undefined && data.ActionID.includes("1C-Action")){
            if ( data.Response !== undefined && data.Response == 'Error') {
                
                const time = await getTime()
                str_error = {}

                CallerID    = data.ActionID.match(/CallerID=([^;]+);/)[1]
                Exten       = data.ActionID.match(/Exten=([^;]+);/)[1]

                str_error.DialStatus          = 'CANCEL'
                str_error.ConnectedLineNum    = Exten
                str_error.UpdateTime          = time
                str_error.BeginTime           = time
                str_error.Channel             = 'PJSIP/'+CallerID
                str_error.EndTime             = time
                str_error.Type                = 'Out'
                
                sendHttp(str_error);    
            }
        }
        // if (data.Event !== undefined && data.Event !== 'FullyBooted' && data.Event !== 'SuccessfulAuth' && data.Event !== 'ChallengeSent' && data.Event !== 'InvalidAccountID' &&  data.Event !== 'VarSet' && data.Event !== 'Newexten' && data.Event !== 'RTCPSent' && data.Event !== 'RTCPSent' && data.Event !== 'RTCPReceived') {
        //     console.log(data);      
        // }
        if (data.Event !== undefined && data.CallerIDNum !== undefined && data.Channel.toLowerCase().includes("555126655") == true && (data.Event == 'Newchannel' || data.Event == 'AgentConnect' || data.Event == 'Hangup' || data.Event == 'DialState' || data.Event == 'DialEnd') ) {
            str_in = in_dials[data.Channel];
            const time = await getTime()
           // console.log(data);
            if (data.Event == 'Newchannel' && data.CallerIDNum !== '<unknown>') {
                str_in =  str_in == undefined ? {} : str_in
                str_in.DialStatus          = 'Ringing'
                str_in.ConnectedLineNum    = data.CallerIDNum
                str_in.UpdateTime          = time
                str_in.BeginTime           = time
                str_in.Type                = 'In'
                str_in.DialCannel          = data.Channel;
                sendHttp(str_in) 
                in_dials[data.Channel]  = str_in
            // }else if (data.Event == 'DialState' && data.DialStatus == 'RINGING' && str_in !== undefined) {
               
            //     str_in =  str_in == undefined ? {} : str_in
            //     str_in.DialStatus          = 'AwaitAnswer'
            //     str_in.ConnectedLineNum    = data.CallerIDNum
            //     str_in.UpdateTime          = Date.now()
            //     str_in.Type                = 'In'
            //     str_in.DialCannel          = data.Channel;
            //     str_in.Channel             = data.DestChannel;
            //     sendHttp(str_in) 
            //     in_dials[data.Channel]  = str_in 
            // }else if (data.Event == 'DialEnd' && data.DialStatus == 'CONGESTION'  && str_in !== undefined) {
            //     str_in =  str_in == undefined ? {} : str_in
            //     str_in.DialStatus          = 'AgentNoAnswer'
            //     str_in.ConnectedLineNum    = data.CallerIDNum
            //     str_in.UpdateTime          = Date.now()
            //     str_in.EndTime             = Date.now()
            //     str_in.Type                = 'In'
            //     str_in.DialCannel          = data.Channel;
            //     str_in.Channel             = data.DestChannel;
            //     sendHttp(str_in) 
            //     in_dials[data.Channel]  = str_in   
            }else if (data.Event == 'AgentConnect' && str_in !== undefined) {
                str_in.DialStatus          = 'Answer'
                str_in.UpdateTime          = time
                str_in.AnswerTime          = time 
                str_in.Type                = 'In'
                str_in.Channel             = data.DestChannel 
                str_in.DialCannel          = data.Channel;
                sendHttp(str_in) 
                in_dials[data.Channel]  = str_in   
            }else if (data.Event == 'Hangup' && str_in !== undefined) {
                if (str_in.ConnectedLineNum !== '<unknown>') {
                    str_in.DialStatus          = str_in.DialStatus == 'Answer' ? 'Complete' : 'NoAnswer'
                    str_in.UpdateTime          = time
                    str_in.EndTime             = time
                    str_in.Type                = 'In'
                    str_in.DialCannel          = data.Channel;
                    sendHttp(str_in)
                    in_dials[data.Channel]  = str_in     
                }
                delete in_dials[data.Channel]  
            } 
        }else if (data.Event !== undefined && (data.Event.toLowerCase().includes("dial") == true || data.Event.toLowerCase().includes("softhanguprequest") == true) ) { 
            if (data.CallerIDNum == '555126655' || data.Event.toLowerCase().includes("softhanguprequest") == true) {
                //console.log(data);
                
                const time = await getTime()
                str                     = dials[data.Channel] == undefined ? {} : dials[data.Channel]
                str.Channel             = data.Channel
                str.ConnectedLineNum    = data.Exten     
                if (str.ConnectedLineNum == 's') {
                    str.ConnectedLineNum    = data.ConnectedLineNum     
                } 
                str.UpdateTime          = time
                if (data.Event == 'DialBegin') { 
                    str.BeginTime       = time
                    sendHttp(str)                 
                }else if (data.Event == 'DialEnd') {
                    str.DialStatus      = data.DialStatus
                    if (data.DialStatus == 'ANSWER') {
                        str.AnswerTime      = time  
                    }
                    sendHttp(str) 
                }else if (data.Event == 'SoftHangupRequest') {
                    str.EndTime      = time
                    str.Type         = 'Out'
                    sendHttp(str)  
                }   
                dials[data.Channel] = str
                if (data.Event == 'SoftHangupRequest') {
                    delete dials[data.Channel]   
                }       
            }  
        }
    } catch (error) {
        console.log(error)         
    }
 }

 function sendHttp(data){
    try {
        data.UpdateTime = Date.now()
        fetch('http://'+c1_server_ip+'/prod_puremilky/hs/call/event', {
        method: 'POST',
        headers: {
            'Authorization': `Basic ${Buffer.from('prog'+":"+'pure2025').toString('base64')}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
        })
        // .then(response => {
        //     return response.text()  
        // }).then(text => {
        //     console.log(text) })
    } catch (error) {
        console.log(error)    
    }
 }

 async function getTime(){
    try {
        const responce = await fetch('http://'+c1_server_ip+'/prod_puremilky/hs/call/time', {
        method: 'GET',
        headers: {
            'Authorization': `Basic ${Buffer.from('prog'+":"+'pure2025').toString('base64')}`}
        })
        let LastWindowsTime = await responce.text();
        return LastWindowsTime
    } catch (error) {
        console.log(error)    
    }
 }

