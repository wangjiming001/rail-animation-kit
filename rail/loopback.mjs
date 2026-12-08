import os from 'node:os';
import {syncBuiltinESMExports} from 'node:module';
const original=os.networkInterfaces.bind(os);
os.networkInterfaces=()=>{try{return original()}catch(e){if(e?.info?.syscall!=='uv_interface_addresses')throw e;return {lo:[{address:'127.0.0.1',family:'IPv4',internal:true,netmask:'255.0.0.0',cidr:'127.0.0.1/8'}]}}};
syncBuiltinESMExports();
