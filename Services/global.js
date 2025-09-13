const jwt = require('jsonwebtoken');
const express = require('express');
const router = express.Router();
const formidable = require('formidable');
const path = require('path');
const fs = require('fs');
const mm = require('../utilities/globalModule');
const CryptoJS = require('crypto-js');
var mime = require('mime');
//const sharp = require('sharp');
// const AWS = require("aws-sdk");
// const mime = require("mime-types");

const AWS = require('aws-sdk');
 
const s3 = new AWS.S3({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION,
});


// const s3 = new AWS.S3({
//     accessKeyId: process.env.AWS_ACCESS_KEY_ID,
//     secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
//     region: process.env.AWS_REGION,
// });

exports.checkAuth = (req, res, next) => {
    try {
        var apikey = req.headers['apikey'];
        var applicationkey = req.headers['applicationkey'];
        console.log("apikey...",apikey)
        console.log("applicationkey",applicationkey)
        if (apikey && applicationkey) {
            const bytes = CryptoJS.AES.decrypt(apikey, process.env.SECRET_KEY);
            var apiKeys = bytes.toString(CryptoJS.enc.Utf8);
            const applicationKeybytes = CryptoJS.AES.decrypt(applicationkey, process.env.SECRET_KEY);
            var applicationKeysKeys = applicationKeybytes.toString(CryptoJS.enc.Utf8);
            if (apiKeys == process.env.APIKEY && applicationKeysKeys == process.env.APPLICATION_KEY) {
                 next();
            } else {
                res.send({
                    "code": 300,
                    "message": "Access Denied...!"
                });
            }
        }
        else {
            res.send({
                "code": 400,
                "message": "Parameter missing"
            });
        }

    } catch (error) {
        console.log(error)
        res.send({
            "code": 400,
            "message": "Server not found..."
        });
    }
}

exports.checkToken = (req, res, next) => {
    let bearerHeader = req.headers['token'];
    if (typeof bearerHeader !== 'undefined') {
        jwt.verify(bearerHeader, process.env.SECRET, (err, authData) => {
            if (err) {
                res.send({
                    'code': 303,
                    'message': 'Invalid token'
                });
            }
            else {
				//req.authData = authData;
                req.body.authData = authData.data;
                next();
            }
        });
    }
    else {
        res.send({
            'code': 400,
            'message': 'Access Denied...!'
        });
    }
}

exports.storeAPIRequestData = (req, res, next) => {
    try {
        const systemDate = mm.getSystemDate();
        const body = req.body;
        const headers = req.headers;
        const query = req.query;
        const params = req.params;
        const data = { body, headers, query, params };

        mm.executeQueryData(`INSERT INTO api_request_data(API_ROUTE,REQUEST_JSON,RECEIVED_TIME, CLIENT_ID) values(?,?,?,?) `, [req.route.path, JSON.stringify(data), systemDate, 1], "middlewareLog", (error, result) => {
            if (error) {
                console.log("Error in storeAPIRequestData", error)
                next()
            } else {
                next();
            }
        })
    } catch (error) {
        console.log(error)
        res.send({
            "code": 500,
            "message": "Something went wrong..."
        });
    }
}

exports.sendOtp = (type, to, subject, body, otp, supportKey, callback) => {
    try {
        var systemDate = mm.getSystemDate();
        var otpSendStatus = '';

        this.sendSMSEmail(type, to, subject, body, (error, resultssms) => {
            if (error) {
                otpSendStatus = 'F';
                console.log("err result otp send ", error)

            }
            else {

                if (type == 'E')
                    var resultssms = { data: { ErrorMessage: "Done" } };
                else
                    var resultssms = JSON.parse(resultssms.replace('SMS SEND : ', ''));

                if (resultssms.data.ErrorMessage == 'Done') {
                    console.log("result otp send with code ", resultssms.code);
                    otpSendStatus = 'S';
                } else {
                    console.log("result otp failed with code ", resultssms.code);
                    otpSendStatus = 'F';
                }
            }
            mm.executeQueryData(`INSERT INTO registration_otp_details(TYPE,TYPE_VALUE,OTP,OTP_MESSAGE,REQUESTED_DATETIME,CLIENT_ID,STATUS) values(?,?,?,?,?,?,?) `, [type, to, otp, body, systemDate, 1, otpSendStatus], supportKey, (error, insertOtpDetails) => {
                if (error) {
                    callback(error);
                }
                else {
                    if (otpSendStatus == 'S') {
                        callback(null);
                    } else {
                        callback(error);
                    }
                }
            });
        });
    } catch (err) { console.log(err) }
}

exports.sendSMSEmail = (type, to, subject, body, callback) => {
    if (type == 'M') {
        mm.sendSMS(to, body, (error, result) => {
            if (error) {
                console.log(error);
                callback(error);
            }
            else {
                console.log("results in ", result);
                callback(null, result)
            }
        });
    } else if (type == 'E') {
        mm.sendEmail(to, subject, body, (error, results) => {
            if (error) {
                console.log(error);
                callback(error);
            }
            else {
                console.log("results in ", results);
                callback(null, results)
            }
        });
    }
}

exports.uploadFiles1309 = function (req, res) {

    const fs = require('fs');
    var folderName = req.params['folderName'];

    if (!folderName || typeof folderName !== 'string') {
        return res.status(400).send({
            code: 400,
            message: "Invalid or missing folder name.",
        });
    }

    var pathName = path.join(__dirname, '../uploads/', folderName);

    if (!fs.existsSync(pathName)) {
        return res.status(400).send({
            code: 400,
            message: "Upload folder does not exist.",
        });
    }

    const form = new formidable.IncomingForm();

    form.parse(req, function (err, fields, files) {
        if (err) {
            console.error("Error parsing form:", err);
            return res.status(500).send({ code: 500, message: "Error parsing form data." });
        }

        if (!files.Image || !files.Image.filepath) {
            return res.status(400).send({ code: 400, message: "No file provided." });
        }

        const oldPath = files.Image.filepath;
        const newPath = path.join(pathName, files.Image.originalFilename);
        const rawData = fs.readFileSync(oldPath);

        fs.writeFile(newPath, rawData, function (err) {
            if (err) {
                console.error("File write error:", err);
                res.status(500).send({ code: 500, message: "Failed to upload." });
            } else {
                res.status(200).send({ code: 200, message: "Uploaded successfully." });
            }
        });
    });
}

// Folder Name = dramaImages
exports.dramaImages = function (req, res) {
    try {
        const form = new formidable.IncomingForm();
        form.parse(req, function (err, fields, files) {
            var oldPath = files.Image.filepath;
            var newPath = path.join(__dirname, '../uploads/dramaImages') + '/' + files.Image.originalFilename;
            var rawData = fs.readFileSync(oldPath)
            fs.writeFile(newPath, rawData, function (err) {
                if (!err) {
                    console.log('uploaded successfully..');
                    res.send({
                        "code": 200,
                        "message": "success",
                    });
                }
                else {
                    res.send({
                        "code": 400,
                        "message": "failed to upload.."
                    });
                }
            })
        })
    }
    catch (err) {
        console.log(err);
        res.send({
            "code": 400,
            "message": "failed to upload.."
        });
    }
}

//Folder Name = castImages
exports.castImages = function (req, res) {
    try {
        const form = new formidable.IncomingForm();
        form.parse(req, function (err, fields, files) {
            var oldPath = files.Image.filepath;
            var newPath = path.join(__dirname, '../uploads/castImages') + '/' + files.Image.originalFilename;
            var rawData = fs.readFileSync(oldPath)
            fs.writeFile(newPath, rawData, function (err) {
                if (!err) {
                    console.log('uploaded successfully..');
                    res.send({
                        "code": 200,
                        "message": "success",
                    });
                }
                else {
                    res.send({
                        "code": 400,
                        "message": "failed to upload.."
                    });
                }
            })
        })
    }
    catch (err) {
        console.log(err);
        res.send({
            "code": 400,
            "message": "failed to upload.."
        });
    }
}

exports.castImages1 = function (req, res) {
    try {
        const form = new formidable.IncomingForm();
        form.parse(req, async function (err, fields, files) {
            if (err) {
                return res.status(400).send({ code: 400, message: 'Form parsing error' });
            }

            const file = files.Image;
            const oldPath = file.filepath;
            const originalName = file.originalFilename;
            const uploadDir = path.join(__dirname, '../uploads/castImages');

            // Make sure the directory exists
            if (!fs.existsSync(uploadDir)) {
                fs.mkdirSync(uploadDir, { recursive: true });
            }

            const originalPath = path.join(uploadDir, originalName);
            const compressedPath = path.join(uploadDir, 'compressed_' + originalName);

            try {
                const rawData = fs.readFileSync(oldPath);

                // Save original image
                fs.writeFileSync(originalPath, rawData);

                // Create and save compressed version
                await sharp(rawData)
                    .resize({ width: 800 }) // Resize width, adjust as needed
                    .jpeg({ quality: 40 }) // Lower quality for faster load
                    .toFile(compressedPath);

                console.log('Uploaded and compressed successfully.');
                res.send({
                    code: 200,
                    message: 'Upload successful',
                    data: {
                        originalImage: `/images/castImages/${originalName}`,
                        compressedImage: `/images/castImages/compressed_${originalName}`
                    }
                });

            } catch (e) {
                console.error(e);
                res.status(500).send({ code: 500, message: 'Image processing failed' });
            }
        });
    } catch (err) {
        console.log(err);
        res.status(500).send({ code: 500, message: 'Upload failed' });
    }
};

//Folder Name = actualTheatreLayoutImage
exports.actualTheatreLayoutImage = function (req, res) {
    try {
        const form = new formidable.IncomingForm();
        form.parse(req, function (err, fields, files) {
            var oldPath = files.Image.filepath;
            var newPath = path.join(__dirname, '../uploads/actualTheatreLayoutImage') + '/' + files.Image.originalFilename;
            var rawData = fs.readFileSync(oldPath)
            fs.writeFile(newPath, rawData, function (err) {
                if (!err) {
                    console.log('uploaded successfully..');
                    res.send({
                        "code": 200,
                        "message": "success",
                    });
                }
                else {
                    res.send({
                        "code": 400,
                        "message": "failed to upload.."
                    });
                }
            })
        })
    }
    catch (err) {
        console.log(err);
    }
}

//Folder Name = bannerImages
exports.bannerImages = function (req, res) {
    try {
        const form = new formidable.IncomingForm();
        form.parse(req, function (err, fields, files) {
            var oldPath = files.Image.filepath;
            var newPath = path.join(__dirname, '../uploads/bannerImages') + '/' + files.Image.originalFilename;
            var rawData = fs.readFileSync(oldPath)
            fs.writeFile(newPath, rawData, function (err) {
                if (!err) {
                    console.log('uploaded successfully..');
                    res.send({
                        "code": 200,
                        "message": "success",
                    });
                }
                else {
                    res.send({
                        "code": 400,
                        "message": "failed to upload.."
                    });
                }
            })
        })
    }
    catch (err) {
        console.log(err);
    }
}

exports.deleteBannerImage = function (req, res) {
    try {
        const FILE_NAME = req.body.FILE_NAME;

        if (!FILE_NAME) {
            return res.status(400).send({
                code: 400,
                message: "File Name is required"
            });
        }

        // Define the file path
        const filePath = path.join(__dirname, '../uploads/bannerImages', FILE_NAME);

        // Check if the file exists
        if (fs.existsSync(filePath)) {
            // Delete the file
            fs.unlink(filePath, (err) => {
                if (err) {
                    console.error("Error deleting the file:", err);
                    return res.status(500).send({
                        code: 500,
                        message: "Failed to delete the file"
                    });
                }
                return res.status(200).send({
                    code: 200,
                    message: "File deleted successfully"
                });
            });
        } else {
            return res.status(404).send({
                code: 404,
                message: "File not found"
            });
        }
    } catch (err) {
        console.error("An error occurred:", err);
        return res.status(500).send({
            code: 500,
            message: "An error occurred while deleting the file"
        });
    }
}

exports.deleteFiles = function (req, res) {
    try {

        const FOLDER_NAME = req.body.FOLDER_NAME;
        const FILE_NAME = req.body.FILE_NAME;

        if (!FOLDER_NAME || !FILE_NAME) {
            return res.status(400).send({
                code: 400,
                message: "Both folder name and file name are required"
            });
        }

        // Generating the file path
        const filePath = path.join(__dirname, '../uploads/', FOLDER_NAME, FILE_NAME);

        // Check if the file exists
        if (fs.existsSync(filePath)) {
            // Delete the file
            fs.unlink(filePath, (err) => {
                if (err) {
                    console.error("Error deleting file:", err);
                    return res.status(500).send({
                        code: 500,
                        message: "Failed to delete the file"
                    });
                }
                return res.status(200).send({
                    code: 200,
                    message: "File deleted successfully"
                });
            });
        } else {
            return res.status(404).send({
                code: 404,
                message: "File not found"
            });
        }
    } catch (err) {
        console.error("An error occurred:", err);
        return res.status(500).send({
            code: 500,
            message: "An error occurred while deleting the file"
        });
    }
}

exports.downloadFileOld = (req, res) => {

    var FOLDER_NAME = req.body.FOLDER_NAME
    var FILE_NAME = req.body.FILE_NAME;

    var supportKey = req.headers['supportkey'];

    try {
        const filePath = path.join(__dirname, '../uploads/', FOLDER_NAME, FILE_NAME);

        var mimetype = mime.lookup(filePath);
        var data = fs.readFileSync(filePath, { encoding: 'binary' });

        res.send({
            "code": 200,
            "message": 'Ready to download',
            "data": data,
            "MIMETYPE": mimetype
        });
    } catch (error) {
        console.log(error);
        res.send({
            "code": 400,
            "message": "Failed to Download.."
        });
    }
}

exports.downloadFile = (req, res) => {
  const FOLDER_NAME = req.body.folderName;
  const FILE_NAME = req.body.filename;
 
  try {
    const filePath = path.join(__dirname, '../uploads/', FOLDER_NAME, FILE_NAME);
    const mimetype = mime.lookup(filePath);
    const base64Data = fs.readFileSync(filePath, { encoding: 'base64' }); // << change here
 
    res.send({
      code: 200,
      message: 'Ready to download',
      data: base64Data, // already base64
      MIMETYPE: mimetype,
    });
  } catch (error) {
    console.log(error);
    res.send({
      code: 400,
      message: 'Failed to Download..',
    });
  }
};

exports.uploadFilesTos3 = function (req, res) {
    const folderName = req.params['folderName'];
    const form = new formidable.IncomingForm();

    form.parse(req, function (err, fields, files) {
        if (err) {
            return res.status(400).send({
                code: 400,
                message: 'Error parsing the form'
            });
        }

        if (!files.Image) {
            return res.status(400).send({
                code: 400,
                message: 'No image file uploaded'
            });
        }

        const file = files.Image;
        const fileContent = fs.readFileSync(file.filepath);
        const fileName = `${folderName}/${file.originalFilename}`;

        const params = {
            Bucket: process.env.S3_BUCKET_NAME,
            Key: fileName,
            Body: fileContent,
            ContentType: file.mimetype
        };

        s3.upload(params, function (s3Err, data) {
            if (s3Err) {
                console.error('S3 Upload Error:', s3Err);
                return res.status(500).send({
                    code: 500,
                    message: 'Failed to upload to S3'
                });
            }

            res.send({
                code: 200,
                message: 'Uploaded successfully to S3',
                fileUrl: data.Location
            });
        });
    });
};

exports.downloadFileS3old = (req, res) => {
    const filename = req.body.filename;
    const folderName = req.body.folderName;

    if (!filename || !folderName) {
        return res.status(400).json({
            success: false,
            message: "Filename and folderName are required.",
        });
    }

    // Construct public URL
    const downloadLink = `https://${process.env.S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${folderName}/${filename}`;

    res.status(200).json({
        success: true,
        message: "Download link generated successfully.",
        downloadLink,
    });
};


exports.downloadFileS3 = async (req, res) => {
    const filename = req.body.filename;
    const folderName = req.body.folderName;

    if (!filename || !folderName) {
        return res.status(400).json({
            code: 400,
            message: "Filename and folderName are required.",
        });
    }

    try {
        const key = `${folderName}/${filename}`;

        // Get file from S3
        const fileObj = await s3.getObject({
            Bucket: process.env.S3_BUCKET_NAME,
            Key: key,
        }).promise();

        // Convert buffer to base64
        const base64Data = fileObj.Body.toString("base64");

        // Guess mimetype from filename
        const mimetype = mime.lookup(filename) || "application/octet-stream";

        res.status(200).json({
            code: 200,
            message: "Ready to download",
            data: base64Data,
            MIMETYPE: mimetype,
        });
    } catch (error) {
        console.error("S3 Download Error:", error);
        res.status(400).json({
            code: 400,
            message: "Failed to download from S3.",
        });
    }
};



exports.uploadFiles = function (req, res) {

    const fs = require('fs');
    var folderName = req.params['folderName'];

    if (!folderName || typeof folderName !== 'string') {
        return res.status(400).send({
            code: 400,
            message: "Invalid or missing folder name.",
        });
    }

    var pathName = path.join(__dirname, '../uploads/', folderName);

    if (!fs.existsSync(pathName)) {
        return res.status(400).send({
            code: 400,
            message: "Upload folder does not exist.",
        });
    }

    const form = new formidable.IncomingForm();
    console.log("form", form)
    form.parse(req, function (err, fields, files) {
        if (err) {
            console.error("Error parsing form:", err);
            return res.status(500).send({ code: 500, message: "Error parsing form data." });
        }

        if (!files.Image || !files.Image.filepath) {
            return res.status(400).send({ code: 400, message: "No file provided." });
        }
        const oldPath = files.Image.filepath;
        const metaObj = JSON.parse(fields.meta); 
        const oldfileName = metaObj.OLD_FILE_NAME;
        // const oldfileName = files.OLD_FILE_NAME;
        console.log("oldfileName", oldfileName)
        const newPath = path.join(pathName, files.Image.originalFilename);
        const rawData = fs.readFileSync(oldPath);
        if (oldfileName && oldfileName.trim() !== "" && oldfileName != null && oldfileName != undefined) {
            const oldFilePath = path.join(pathName, oldfileName);
            console.log("oldFilePath", oldFilePath)
            if (fs.existsSync(oldFilePath)) {
                fs.unlinkSync(oldFilePath);
            } else {
                console.log("Old file not found, skipping deletion.");
            }
        }
        fs.writeFile(newPath, rawData, function (err) {
            if (err) {
                console.error("File write error:", err);
                res.status(500).send({ code: 500, message: "Failed to upload." });
            } else {
                res.status(200).send({ code: 200, message: "Uploaded successfully." });
            }
        });
    });
}