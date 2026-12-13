const {createDecipheriv}=require('node:crypto')
module.exports=function decrypt(value,key){
 const bytes=Buffer.from(value,'base64')
 const cipher=createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12))
 cipher.setAuthTag(bytes.subarray(12,28))
 return Buffer.concat([cipher.update(bytes.subarray(28)),cipher.final()]).toString('utf8')
}
