import axios from "axios";
import * as cheerio from 'cheerio';
import JEEMainsMongoClient from "./dbConnect.js";
import EmailService from "./mail.js";
import schedule  from "node-schedule";
import express from "express";
// seconds minute hour dayOfMonth month dayOfWeek (read right to left)
schedule.scheduleJob('58 * * * *', function () {
    initNotifications();
});

let port = process.env.PORT || 3000;
let notifApp = express();

notifApp.listen(port, function(){
    console.log('Started listening upon '+ port);
});
let fetchUrl = function (url) {
    return new Promise(function (resolve, reject) {
        axios({
            method: 'GET',
            url: url
        }).then(resolve, reject);
    })

}
let JEEClient = new JEEMainsMongoClient();
let EmailClient = new EmailService();
EmailClient.initSMTP();

async function initNotifications() {
    try {
        let dbSavedNotif = {};
        await JEEClient.getNotifications(dbSavedNotif);
        let url = `https://jeemain.nta.nic.in/`;
        let response = await fetchUrl(url);

        let parsedHTML = cheerio.load(response.data);
        let notificationsPanel = parsedHTML(`.vc_row.wpb_row .scrollable-notices .vc_tta-panels-container .vc_tta-panel.vc_active .vc_tta-panel-body ul li`);
        let notificationsObj = {};
        notificationsPanel.each((i, li) => {
            let advisChild = li.children[1];
            let advisoryLink = advisChild.attribs.href;
            let advisoryTxt = advisChild.children[0].data;
            notificationsObj[advisoryLink] = advisoryTxt;
        });
        let notifToPush = {};
        let dbNotifsArr = Object.keys(dbSavedNotif);
        let notifsKey = Object.keys(notificationsObj);
        if (notifsKey.length > 0) {
            if (dbNotifsArr.length == 0) {
                notifToPush = notificationsObj;
            } else {
                notifsKey.forEach(keyN => {
                    if (!dbSavedNotif[keyN]) {
                        notifToPush[keyN] = notificationsObj[keyN];
                    }
                });
            }
        }

        if (Object.keys(notifToPush).length > 0) {
            await EmailClient.sendNotifications(notifToPush)
            await JEEClient.pushNotifications(notifToPush);
        }   
    } catch (e) {
        console.log(e);
    } finally {
        await JEEClient.disconnectConnection();
    }

}
