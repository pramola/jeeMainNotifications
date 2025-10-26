import { MongoClient, ServerApiVersion } from 'mongodb';
const uri = process.env.NOTIF_APP_DB_URL;
// Create a MongoClient with a MongoClientOptions object to set the Stable API version

let client ;
let SUCCESS = '200', SERVER_FAILURE = '500', USER_FAILURE = '400';
let EMAIL_COLLECTION = 'emails', NOTIF_COLLECTION = 'notifications', JEE_DB = 'jeeMainDB';
class JEEMainsMongoClient {
  constructor() {
    if (!!JEEMainsMongoClient.instance) {
      return JEEMainsMongoClient.instance;
    }
    JEEMainsMongoClient.instance = this;
    client = client ? client : new MongoClient(uri, {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
      }
    });
    // client.db("jeeMainDB").createCollection('notifications',{
    //   validator : {
    //     $jsonSchema: {
    //       bsonType: "object",
    //       title: "Notification Validation",
    //       required : ["linkName","heading"],
    //       properties :{
    //         linkName : {
    //           bsonType : "string",
    //           description : "Link as the key name as it will be unique"
    //         },
    //         heading : {
    //           bsonType : "string",
    //           description : "Heading shown upon the notifications"
    //         }
    //       }
    //     }
    //   }
      
    // })
    return this;
  }

  async establishConnection() {
    await client.connect();
    // Send a ping to confirm a successful connection
    await client.db(JEE_DB).command({ ping: 1 });
    console.log('!!! Connection Established !!!!')
  }
  async disconnectConnection() {
    // Ensures that the client will close when you finish/error of the application level
    await client.close();
  }

  getNotifications( dbNotifs){
    let that = this;
    return new Promise(async (resolve) => {
      try {
        await that.establishConnection();
        let notifs = await client.db(JEE_DB).collection(NOTIF_COLLECTION)
        let cursorRes = await notifs.find();
        for await (const notif of cursorRes){
          dbNotifs[notif.linkName] = notif.heading;
        }
      } catch(e){
        await that.disconnectConnection();
      } finally {
        resolve(  dbNotifs);
      }
    })
  }

  async pushNotifications(notifs){
    let that = this;
    return new Promise(async function(resolve, reject){
        await that.establishConnection();
        let promiseArr = [];
        Object.keys(notifs).forEach( async (link) => {
          let insertProm = client.db(JEE_DB).collection(NOTIF_COLLECTION).insertOne({
            linkName : link,
            heading : notifs[link]
          });
          promiseArr.push(insertProm);
        });
        Promise.all(promiseArr).then(function(){
          resolve(SUCCESS);
        },async function(){
          await that.disconnectConnection();
          resolve(SERVER_FAILURE);
        });
    });
  }

  async getEmailIds(){
    let that = this;
    return new Promise(async function(resolve,reject){
      let emails = [];
      try {
        await that.establishConnection();
        let emailCollection = await client.db(JEE_DB).collection(EMAIL_COLLECTION);
        let emailDocs = await emailCollection.find();
        for await(let email of emailDocs){
          emails.push(email.emailId);
        }
      } catch(e){
        await that.disconnectConnection();
      } finally{
        resolve(emails);
      }
      
    });
  }

  async pushEmail(email) {
    let that = this;
    return new Promise(async function (resolve, reject) {
      await that.establishConnection();
      let insertProm = await client.db(JEE_DB).collection(EMAIL_COLLECTION).insertOne({
        title: email.title,
        emailId: email.emailId,
        userName: email.userName
      });
      Promise.all([insertProm]).then(function () {
        resolve(SUCCESS);
      }, async function () {
        await that.disconnectConnection();
        resolve(SERVER_FAILURE);
      });
    });
  }

}

export default JEEMainsMongoClient;
