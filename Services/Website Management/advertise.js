const mm = require('../../utilities/globalModule');
const { validationResult, body } = require('express-validator');
const logger = require("../../utilities/logger");


const applicationkey = process.env.APPLICATION_KEY;

var advertisementMaster = "advertisement_master";
var viewAdvertisementMaster = "view_" + advertisementMaster;


function reqData(req) {

    var data = {
TITLE_EN: req.body.TITLE_EN,
TITLE_MR: req.body.TITLE_MR,
DESCRIPTION_EN: req.body.DESCRIPTION_EN,
DESCRIPTION_MR: req.body.DESCRIPTION_MR,
IMG_URL: req.body.IMG_URL,
STATUS: req.body.STATUS?'1':'0',
SEQUENCE_NO: req.body.SEQUENCE_NO,
 CLIENT_ID :req.body.CLIENT_ID,
 CITY_ID : req.body.CITY_ID

    }
    return data;
}



exports.validate = function () {
    return [

body('TITLE_EN',' parameter missing').exists(),body('TITLE_MR',' parameter missing').exists(),body('DESCRIPTION_EN',' parameter missing').exists(),body('DESCRIPTION_MR',' parameter missing').exists(),body('IMG_URL',' parameter missing').exists(),body('SEQUENCE_NO').isInt(),body('ID').optional(),

  
    ]
}


exports.get = (req, res) => {

    var pageIndex = req.body.pageIndex ? req.body.pageIndex : '';

    var pageSize = req.body.pageSize ? req.body.pageSize : '';
    var start = 0;
    var end = 0;

    console.log(pageIndex + " " + pageSize)
    if (pageIndex != '' && pageSize != '') {
        start = (pageIndex - 1) * pageSize;
        end = pageSize;
        console.log(start + " " + end);
    }

    let sortKey = req.body.sortKey ? req.body.sortKey : 'ID';
    let sortValue = req.body.sortValue ? req.body.sortValue : 'DESC';
    let filter = req.body.filter ? req.body.filter : '';
 	var IS_FILTER_WRONG = mm.sanitizeFilter(filter);
    let criteria = '';

    if (pageIndex === '' && pageSize === '')
        criteria = filter + " order by " + sortKey + " " + sortValue;
    else
        criteria = filter + " order by " + sortKey + " " + sortValue + " LIMIT " + start + "," + end;

    let countCriteria = filter;
    var supportKey = req.headers['supportkey'];
    try {

        if (IS_FILTER_WRONG == "0") {
        mm.executeQuery('select count(*) as cnt from ' + viewAdvertisementMaster + ' where 1 ' + countCriteria, supportKey, (error, results1) => {
            if (error) {
                console.log(error);
                //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
		logger.error( supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);	                
		res.status(400).json({
                    "code": 400,
                    "message": "Failed to get advertisements count.",
                });
            }
            else {
                console.log(results1);
                mm.executeQuery('select * from ' + viewAdvertisementMaster + ' where 1 ' + criteria, supportKey, (error, results) => {
                    if (error) {
                        console.log(error);
                        //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                        logger.error( supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
			res.status(400).json({
                            "code": 400,
                            "message": "Failed to get advertisement information."
                        });
                    }
                    else {

                            
                        res.status(200).json({
                            "code": 200,
                            "message": "success",
                            "count": results1[0].cnt,
                            "data": results
                        });
                    }
                });
            }
        });
 }
    else{
        res.status(400).json({
            // code: 400,
            message: "Invalid filter parameter.",
        });
    }
    } catch (error) {
        //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
        logger.error( supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
	console.log(error);
  res.status(500).json({
            // code: 500,
            message: "Something went wrong."
        });
    }

}


exports.create = (req, res) => {

    var data = reqData(req);
    const errors= validationResult(req);
    var supportKey = req.headers['supportkey'];

    if (!errors.isEmpty()) {

        console.log(errors);
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData('INSERT INTO ' + advertisementMaster + ' SET ?', data, supportKey, (error, results) => {
                if (error) {
                    console.log(error);
                    //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                    logger.error( supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
			res.status(400).json({
                        "code": 400,
                        "message": "Failed to save advertisement information..."
                    });
                }
                else {
                    console.log(results);
                    res.status(200).json({
                        "code": 200,
                        "message": "Advertisement information saved successfully...",
                    });
                }
            });
        } catch (error) {
            //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
            logger.error( supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);
		console.log(error);
 	 res.status(500).json({
                // code: 500,
                message: "Something went wrong."
            });
        }
    }
}





exports.update = (req, res) => {
    const errors = validationResult(req);
    //console.log(req.body);
    var data = reqData(req);
    var supportKey = req.headers['supportkey'];
    var criteria = {
        ID: req.body.ID,
    };
    var systemDate = mm.getSystemDate();
    var setData = "";
    var recordData = [];
    Object.keys(data).forEach(key => {

        //data[key] ? setData += `${key}= '${data[key]}', ` : true;
       // setData += `${key}= :"${key}", `;
      data[key] ? setData += `${key}= ? , `: true;
        data[key] ? recordData.push(data[key]): true;
    });

    if (!errors.isEmpty()) {
        console.log(errors);
        res.status(422).json({
            "code": 422,
            "message": errors.errors
        });
    }
    else {
        try {
            mm.executeQueryData(`UPDATE ` + advertisementMaster + ` SET ${setData} CREATED_MODIFIED_DATE = '${systemDate}' where ID = ${criteria.ID} `,recordData, supportKey, (error, results) => {
                if (error) {
                    //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
                logger.error( supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);    
		console.log(error);
                     res.status(400).json({
                        "code": 400,
                        "message": "Failed to update advertisement information."
                    });
                }
                else {
                    console.log(results);
                    res.status(200).json({
                        "code": 200,
                        "message": "Advertisement information updated successfully...",
                    });
                }
            });
        } catch (error) {
            //logger.error('APIK:' + req.headers['apikey'] +' '+supportKey+ ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), req.headers['supportkey']);
        logger.error( supportKey + ' ' + req.method + " " + req.url + ' ' + JSON.stringify(error), applicationkey);    
	console.log(error);
  	    res.status(500).json({
                // code: 500,
                message: "Something went wrong."
            });
        }
    }
}