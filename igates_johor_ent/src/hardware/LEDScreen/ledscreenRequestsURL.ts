

export class LedScreenRequestURL {
    async sentHtmltext(message: string) {
        let payload = {
            "type": "commandXixunPlayer",
            "command": {
                "_type": "PlayXixunTask",
                "task": {
                    "items": [
                        {
                            "_program": {

                                "layers": [
                                    {

                                        "sources": [
                                            {
                                                "_type": "Countdown",
                                                "id": "ac6fb3c0-7661-4487-861b-74fd9f5bff1f",
                                                "name": "Countdown",
                                                "lineHeight": 1.4,
                                                "time": "2023-1-1 00:00",
                                                //"html": `<div style='color:red; font-size:25px; text-align:center;  justify-content:center; align-items:center;'${message}</div>`,
                                                "html": `<div style='color:red; font-size:25px; text-align:center; justify-content:center; align-items:center;'>${message}</div>`,
                                                "timeSpan": 10,
                                                "left": 4,
                                                "top": 30,
                                                "width": 128,
                                                "height": 100
                                            }
                                        ]
                                    }
                                ]
                            }
                        }
                    ]
                }
            }
        }
        return payload;
    }
    async showLogoOnScreen() {
        let payload = {
            "type": "commandXixunPlayer",
            "_id": "e8c86558-92f8-4a19-82d5-5bc74e6a1afd",
            "command": {
                "_type": "PlayXixunTask",
                "id": "5c4a3b8e-17e6-4f4a-9d79-bbcbf1dce02e",
                "preDownloadURL": "http://10.10.30.103:8081/",//Material link, used to concatenate the IDs in the source to form a complete link for device download of materials. This parameter can also be omitted and a URL field can be added to the source to fill in the complete material download link. Please refer to the example section bel,
                "notificationURL": "http://192.168.2.105:8083/getJSON",//post function address，receiving the program download process
                "task": {
                    "_id": "c4f113fb-2c4d-4382-9e70-d0d20d53610a",
                    "name": "program test",
                    "insert": false,
                    "items": [
                        {
                            "_id": "combined-program-1",
                            "_program": {
                                "_id": "28dd2786-51c9-11e9-9b24-4ccc6a95f6dc",
                                "totalSize": 4856,
                                "name": "image program test",
                                "width": 100,
                                "height": 100,
                                "__v": 0,
                                "layers": [
                                    {
                                        "repeat": false,
                                        "sources": [
                                            {
                                                "_type": "Image",
                                                "md5": "bc0dca69a72761464815bb4bca61d5b0",
                                                "name": "NafithLogo.png",
                                                "mime": "image/png",
                                                "size": 4856,
                                                "fileExt": ".png",
                                                "id": "NafithLogo.png",
                                                "playTime": 0,
                                                "timeSpan": 10,
                                                "left": 10,
                                                "top": 20,
                                                "width": 100,
                                                "height": 30,
                                                "entryEffect": "None",
                                                "exitEffect": "None",
                                                "entryEffectTimeSpan": 0,
                                                "exitEffectTimeSpan": 0
                                            },
                                            {
                                                "_type": "Image",
                                                "md5": "ab077039bae6621d12ad47d8252350e9",
                                                "name": "johorPortal.jpg",
                                                "mime": "image/jpg",
                                                "size": 4372,
                                                "fileExt": ".jpg",
                                                "id": "johorPortal.jpg",
                                                "playTime": 0,
                                                "timeSpan": 10,
                                                "left": 10,
                                                "top": 80,
                                                "width": 100,
                                                "height": 50,
                                                "entryEffect": "None",
                                                "exitEffect": "None",
                                                "entryEffectTimeSpan": 0,
                                                "exitEffectTimeSpan": 0
                                            }
                                        ]
                                    },
                                    {
                                        "repeat": false,
                                        "sources": [
                                            {
                                                "_type": "Countdown",
                                                "id": "ac6fb3c0-7661-4487-861b-74fd9f5bff1f",
                                                "name": "Countdown",
                                                "lineHeight": 1.4,
                                                "time": "2023-1-1 00:00",
                                                "html": "<div style='color:red; font-size:11px; text-align:center; width:100%; display:flex; justify-content:center; align-items:center;'></div>",
                                                "playTime": 0,
                                                "timeSpan": 10,
                                                "left": 4,
                                                "top": 127,
                                                "width": 128,
                                                "height": 50,
                                                "entryEffect": "None",
                                                "exitEffect": "None",
                                                "entryEffectTimeSpan": 0,
                                                "exitEffectTimeSpan": 0
                                            }
                                        ]
                                    }
                                ]
                            },
                            "repeatTimes": 1,
                            "schedules": [
                                {
                                    "filterType": "None",
                                    "timeType": "Range",
                                    "startTime": "00:00",
                                    "endTime": "23:59",
                                    "dateType": "All"
                                }
                            ]
                        }
                    ]
                }
            }
        }


        return payload;

    }
}