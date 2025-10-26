import nodemailer from 'nodemailer';
import JEEMainsMongoClient from "./dbConnect.js";


let OFFICIAL_MAIL = process.env.NOTIF_APP_SENDER_ORG_EMAIL;
class EmailService {

    constructor() {
        if (EmailService.instance) {
            return EmailService.instance;
        }
        return EmailService.instance = this;
    }

    initSMTP() {
        this.mailer = this.mailer ? this.mailer : nodemailer.createTransport({
            host: "smtp-relay.brevo.com",
            port: 587,
            secure: false, // true for 465, false for other ports
            auth: {
                user: "9a0194001@smtp-brevo.com",
                pass: "DMsNFtUf5BAkvrTz",
            },
        });
        this.mongoClient = this.mongoClient ? this.mongoClient : new JEEMainsMongoClient();
    }

    async getMails() {
        return await this.mongoClient.getEmailIds();
    }

    registerEmailId(userObj) {
        this.mongoClient.pushEmail(userObj);
    }

    async sendNotifications(notifToPush) {
        let notifHTMLTemplateOpening =
            `<!DOCTYPE html>
            <html lang="en">
            <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Notifications</title>
            <style>
                body {
                font-family: Arial, sans-serif;
                margin: 0;
                padding: 0;
                background-color: #f7f7f7;
                }
                .container {
                max-width: 600px;
                margin: 20px auto;
                padding: 20px;
                background-color: #fff;
                border: 1px solid #ddd;
                border-radius: 10px;
                box-shadow: 0 0 10px rgba(0, 0, 0, 0.1);
                }
                .notification {
                padding: 10px;
                border-bottom: 1px solid #ddd;
                }
                .notification:last-child {
                border-bottom: none;
                }
                .notification .title {
                font-weight: bold;
                font-size: 16px;
                margin-bottom: 5px;
                }
                .notification .message {
                font-size: 14px;
                color: #666;
                }
            </style>
            </head>
            <body>
            <div class="container">
                <h2>Notifications</h2>
                <div class="notification-stack">`
        let notifHTMLTemplateClosing = `</div>
                                        </div>
                                        </body>
                                    </html>`
        let notifHTMLTemplate = '';
        let plainTextFallback = '';
        Object.keys(notifToPush).forEach(notifLink => {
            let msg = notifToPush[notifLink];
            plainTextFallback += msg + ': Link - ' + notifLink + ' | ';
            let notifDiv = `<div class="notification">
                <div class="title">${msg} <a href="${notifLink}"> Follow Link </a></div>
            </div>`
            notifHTMLTemplate += notifDiv;
        });
        let finalHTMLTemplate = notifHTMLTemplateOpening + notifHTMLTemplate + notifHTMLTemplateClosing;
        let that = this;
        return new Promise(async function (resolve, reject) {
            let emailIds = await that.getMails();
            let mailOptions = {
                from: OFFICIAL_MAIL,
                bcc: [...emailIds],
                subject: 'JEE Mains | Latest Information',
                text: plainTextFallback,
                html: finalHTMLTemplate
            }
            that.mailer.sendMail(mailOptions, (error, info) => {
                if (error) {
                    reject(error);
                } else {
                    resolve(info);
                }
            });
        });

    }

}

export default EmailService;
