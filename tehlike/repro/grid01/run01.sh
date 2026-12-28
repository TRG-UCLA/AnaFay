cd /tmp/work/eshm20/repo/oq_computational/oq_configuration_eshm20_v12e_region_main
export OQ_DATADIR=/tmp/work/run/data
for n in $(seq -w 0 23); do n=g$n; [ -s /tmp/work/g01/$n.npz ] && continue
 s=$(date +%s); /tmp/work/oq3.11/bin/oq engine --run job_$n.ini > /tmp/work/g01/$n.log 2>&1
 c=$(grep -o "/tmp/work/run/data/calc_[0-9]*.hdf5" /tmp/work/g01/$n.log | tail -1)
 [ -n "$c" ] && /tmp/work/oq3.11/bin/python /tmp/work/save01.py $c $n >> /tmp/work/g01/done.txt 2>&1 && echo "$n $(( $(date +%s)-s )) s $(date)" >> /tmp/work/g01/done.txt || { echo "$n FAILED $(date)" >> /tmp/work/g01/done.txt; sleep 5; }
done; echo ALL >> /tmp/work/g01/done.txt
