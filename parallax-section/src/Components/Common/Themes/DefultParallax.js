import InnerContent from './InnerContent';

const DefultParallax = ({ speed, parallaxImgEl }) => {
  return (
    <>
      <div className='BPDefaultParallx'>
        <div className='psbParallaxImg' data-speed={speed} ref={parallaxImgEl}>

        </div>

        <div className='psbParallaxSection'>
          <InnerContent/>
        </div>
      </div>
    </>
  )
}

export default DefultParallax
