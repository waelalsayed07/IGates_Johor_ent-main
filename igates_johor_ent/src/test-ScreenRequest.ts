//import { LedScreenService } from './hardware/LEDScreen/ledscreen.service';
import { LedScreenRequestURL } from './hardware/LEDScreen/ledscreenRequestsURL';
// Import or define the class
// import { LedScreenRequestURL } from './your-file-path'; // if using modules

const screenRequest = new LedScreenRequestURL();

// Call the method and handle the returned payload
(async () => {
  const message = "Hello LED Screen!";
  const result = await screenRequest.sentHtmltext(`Done <br> Weight  is <br> `);
  console.log(result);
})();